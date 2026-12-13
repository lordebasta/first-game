mod state;

use std::io::{BufRead, BufReader, Write};
use std::net::{TcpListener, TcpStream};
use std::time::Duration;
use state::Game;

fn respond(stream: &mut TcpStream, status: &str, content_type: &str, body: &[u8]) -> std::io::Result<()> {
    write!(stream, "HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n", body.len())?;
    stream.write_all(body)
}

fn handle(stream: &mut TcpStream, game: &mut Game) -> std::io::Result<()> {
    stream.set_read_timeout(Some(Duration::from_secs(1)))?;
    stream.set_write_timeout(Some(Duration::from_secs(1)))?;
    let mut reader = BufReader::new(&mut *stream);
    let mut first = String::new();
    reader.read_line(&mut first)?;
    for line in reader.lines() {
        if line?.is_empty() { break; }
    }
    let mut request = first.split_whitespace();
    let method = request.next();
    let path = request.next();
    if let (Some("POST"), Some(path)) = (method, path) {
        if let Some(action) = path.strip_prefix("/action/") {
            match action {
                "start" => *game = Game::new(false),
                "advanced" => *game = Game::new(true),
                _ => game.act(action),
            }
            return respond(stream, "200 OK", "application/json", game.json().as_bytes());
        }
    }
    if method == Some("GET") && path == Some("/state") {
        game.advance();
        return respond(stream, "200 OK", "application/json", game.json().as_bytes());
    }
    let file = match (method, path) {
        (Some("GET"), Some("/")) => Some(("text/html; charset=utf-8", "index.html")),
        (Some("GET"), Some("/style.css")) => Some(("text/css; charset=utf-8", "style.css")),
        (Some("GET"), Some("/app.js")) => Some(("text/javascript; charset=utf-8", "app.js")),
        (Some("GET"), Some("/audio.js")) => Some(("text/javascript; charset=utf-8", "audio.js")),
        (Some("GET"), Some("/assets/lookout-tramonto.png")) => Some(("image/png", "assets/lookout-tramonto.png")),
        (Some("GET"), Some("/assets/lookout-alba.png")) => Some(("image/png", "assets/lookout-alba.png")),
        (Some("GET"), Some("/assets/lookout-temporale.png")) => Some(("image/png", "assets/lookout-temporale.png")),
        _ => None,
    };
    if let Some((kind, file)) = file {
        if let Ok(bytes) = std::fs::read(file) {
            return respond(stream, "200 OK", kind, &bytes);
        }
    }
    respond(stream, "404 Not Found", "text/plain", b"404")
}

fn main() -> std::io::Result<()> {
    let port = std::env::args().nth(1).unwrap_or_else(|| "4176".to_owned()).parse::<u16>()
        .expect("Inserire un numero di porta.");
    let listener = TcpListener::bind(("127.0.0.1", port))?;
    println!("The Zone Likes It Quiet · http://127.0.0.1:{port}");
    let mut game = Game::new(false);
    for stream in listener.incoming() {
        if let Ok(mut stream) = stream {
            let _ = handle(&mut stream, &mut game);
        }
    }
    Ok(())
}
