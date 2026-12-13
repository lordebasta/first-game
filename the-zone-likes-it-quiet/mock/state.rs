use std::time::{Duration, Instant};

const OUTING: Duration = Duration::from_secs(5);
const TICK: Duration = Duration::from_secs(3);
const MEAL_TICKS: u32 = 10;
const HARVEST_TICKS: u32 = 4;
const SALVAGE_TICKS: u32 = 6;
const GARDEN_BASE_COST: u32 = 7;
const GARDEN_COST_STEP: u32 = 3;
const FOOD_PER_GARDEN: u32 = 1;

pub struct Game {
    advanced: bool,
    food: u32,
    materials: u32,
    materials_found: u32,
    health: u32,
    respect: u32,
    stability: u32,
    trips: u32,
    private_room: bool,
    gardens: u32,
    housing: bool,
    reinforced: bool,
    leader: bool,
    priority: u32,
    resident_priorities: [u32; 2],
    outing: Option<Instant>,
    tick: Instant,
    ticks: u32,
    last_update: Instant,
    pub log: Vec<String>,
}

impl Game {
    pub fn new(advanced: bool) -> Self {
        let now = Instant::now();
        let mut game = Self {
            advanced, food: 3, materials: 0, materials_found: 0, health: 100, respect: 0, stability: 100,
            trips: 0, private_room: false, gardens: 0, housing: false, reinforced: false,
            leader: false, priority: 0, resident_priorities: [1, 2], outing: None,
            tick: now, ticks: 0, last_update: now, log: Vec::new(),
        };
        game.note("Dopo giorni di cammino hai trovato una valle tranquilla. In cima alla vedetta la porta cede al primo tentativo. Hai un tetto e tre razioni.");
        if advanced {
            game.food = 14;
            game.add_materials(12);
            game.health = 82;
            game.respect = 6;
            game.stability = 74;
            game.trips = 7;
            game.private_room = true;
            game.gardens = 1;
            game.housing = true;
            game.reinforced = true;
            game.note("Ada e Milo si sono sistemati nell'alloggio ai piedi della torre. Qualcosa ha piegato il rinforzo sul lato nord durante la notte.");
        }
        game
    }

    fn note(&mut self, line: impl Into<String>) {
        self.log.push(line.into());
        if self.log.len() > 14 {
            self.log.remove(0);
        }
    }

    fn can_leave(&self) -> bool {
        self.outing.is_none() && self.health >= 30
    }

    fn start_outing(&mut self, now: Instant) {
        self.outing = Some(now + OUTING);
        self.note("Scendi dalla vedetta e segui la pista di servizio.");
    }

    fn add_materials(&mut self, amount: u32) {
        self.materials += amount;
        self.materials_found += amount;
    }

    fn resident_output(&self, task: u32, weights: [u32; 2]) -> [u32; 2] {
        std::array::from_fn(|index| {
            if self.leader && self.resident_priorities[index] == task { weights[index] } else { 0 }
        })
    }

    fn food_from_gardens(&self) -> u32 {
        self.gardens * FOOD_PER_GARDEN
    }

    fn meals(&self) -> u32 {
        if self.housing { 3 } else { 1 }
    }

    fn garden_cost(&self) -> u32 {
        GARDEN_BASE_COST + self.gardens * GARDEN_COST_STEP
    }

    pub fn advance(&mut self) {
        let now = Instant::now();
        let idle = now.duration_since(self.last_update);
        self.last_update = now;
        if idle > Duration::from_secs(12) {
            self.tick += idle;
            self.outing = self.outing.map(|end| end + idle);
        }
        while now.duration_since(self.tick) >= TICK {
            self.tick += TICK;
            self.ticks += 1;
            if self.outing.is_none() {
                let recovery = if self.food > 0 { 8 } else { 4 };
                self.health = (self.health + recovery).min(100);
            }
            if self.ticks % MEAL_TICKS == 0 {
                self.food = self.food.saturating_sub(self.meals());
            }
            if self.gardens > 0 && self.ticks % HARVEST_TICKS == 0 {
                let workers = self.resident_output(1, [2, 1]);
                self.food += self.food_from_gardens() + workers.iter().sum::<u32>();
            }
            if self.ticks % SALVAGE_TICKS == 0 {
                let workers = self.resident_output(2, [1, 2]);
                self.add_materials(workers.iter().sum());
            }
        }
        if self.outing.is_some_and(|end| now >= end) {
            self.outing = None;
            self.trips += 1;
            let food = 2 + self.trips % 2;
            let materials = match self.trips { 1 => 2, 2 => 3, 3 => 2, n => (n % 3 != 0) as u32 * 2 };
            self.health = self.health.saturating_sub(20);
            self.food += food;
            self.add_materials(materials);
            self.respect += 1;
            let extra = if materials > 0 { format!(" e {materials} materiali") } else { String::new() };
            self.note(format!("Depositi nella cassa {food} porzioni di cibo{extra}."));
        }
        if self.priority == 1 && self.health == 100 && self.can_leave() {
            self.start_outing(now);
        }
    }

    pub fn act(&mut self, action: &str) {
        self.advance();
        match action {
            "search" if self.can_leave() => self.start_outing(Instant::now()),
            "room" if !self.private_room && self.materials >= 5 => {
                self.materials -= 5;
                self.private_room = true;
                self.note("Hai ricavato una camera nella vedetta. Ora puoi programmare le tue uscite.");
            }
            "garden" if self.materials >= self.garden_cost() => {
                self.materials -= self.garden_cost();
                self.gardens += 1;
                self.note(format!("Hai preparato un giardino sotto la vedetta. Giardini attivi: {}.", self.gardens));
            }
            "housing" if !self.housing && self.private_room && self.materials >= 9 => {
                self.materials -= 9;
                self.housing = true;
                self.note("Ada e Milo ti chiedono di restare. Hanno portato ciascuno una razione.");
                self.food += 2;
            }
            "reinforce" if !self.reinforced && self.housing && self.materials >= 6 => {
                self.materials -= 6;
                self.reinforced = true;
                self.note("Hai rinforzato la vedetta. Ora puoi controllare la stabilità della struttura.");
            }
            "repair" if self.reinforced && self.stability < 100 && self.materials >= 3 => {
                self.materials -= 3;
                self.stability = (self.stability + 26).min(100);
                self.note("Hai riparato il rinforzo a nord.");
            }
            "lead" if self.housing && !self.leader && self.respect >= 5 => {
                self.respect -= 5;
                self.leader = true;
                self.note("Ada e Milo ti affidano le priorità dei lavori.");
            }
            "manual" => self.priority = 0,
            "auto-search" if self.private_room => self.priority = 1,
            "ada-garden" if self.leader => self.resident_priorities[0] = 1,
            "ada-salvage" if self.leader => self.resident_priorities[0] = 2,
            "milo-garden" if self.leader => self.resident_priorities[1] = 1,
            "milo-salvage" if self.leader => self.resident_priorities[1] = 2,
            _ => {}
        }
    }

    pub fn json(&self) -> String {
        let seconds = self.outing.map_or(0, |end| end.saturating_duration_since(Instant::now()).as_secs() + 1);
        let log = self.log.iter().map(|line| format!("{line:?}")).collect::<Vec<_>>().join(",");
        let growers = if self.gardens > 0 { self.resident_output(1, [2, 1]) } else { [0, 0] };
        let salvagers = self.resident_output(2, [1, 2]);
        format!(concat!(
            "{{\"scenario\":\"{}\",\"food\":{},\"materials\":{},\"health\":{},\"respect\":{},\"stability\":{},",
            "\"trips\":{},\"privateRoom\":{},\"gardens\":{},\"gardenCost\":{},\"gardenUnlocked\":{},",
            "\"housing\":{},\"reinforced\":{},\"leader\":{},\"priority\":{},\"residentPriorities\":{:?},",
            "\"seconds\":{},\"canLeave\":{},",
            "\"flows\":{{\"meals\":{},\"mealSeconds\":{},\"gardenFood\":{},\"foodPerGarden\":{},",
            "\"growers\":{:?},\"harvestSeconds\":{},\"salvagers\":{:?},\"salvageSeconds\":{}}},",
            "\"log\":[{}]}}"
        ), if self.advanced { "advanced" } else { "start" }, self.food, self.materials, self.health, self.respect, self.stability,
        self.trips, self.private_room, self.gardens, self.garden_cost(), self.materials_found >= GARDEN_BASE_COST,
        self.housing, self.reinforced, self.leader, self.priority, self.resident_priorities,
        seconds, self.can_leave(), self.meals(), TICK.as_secs() * u64::from(MEAL_TICKS),
        self.food_from_gardens(), FOOD_PER_GARDEN, growers, TICK.as_secs() * u64::from(HARVEST_TICKS),
        salvagers, TICK.as_secs() * u64::from(SALVAGE_TICKS), log)
    }
}
