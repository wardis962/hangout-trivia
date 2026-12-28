export interface BluffQuestion {
  /** The gap is written as "____". */
  prompt: string;
  /** "Shown text|other|accepted|words". Typing any of them counts as knowing the truth. */
  truth: string;
  /** Prepared lies for small groups. False, but believable. */
  decoys: readonly string[];
  /** Shown at the reveal: why it is true. */
  fact: string;
}

const b = (prompt: string, truth: string, decoys: readonly string[], fact: string): BluffQuestion => ({
  prompt,
  truth,
  decoys,
  fact,
});

export const BLUFFS: readonly BluffQuestion[] = [
  // Animals
  b("In Switzerland, it is against the law to keep only one ____.", "Guinea pig|guinea pigs", ["Hamster", "Turtle", "Snake", "Dog", "Cat"], "Guinea pigs get lonely, so Swiss law says they need company."),
  b("The national animal of Scotland is the ____.", "Unicorn", ["Sheep", "Red deer", "Eagle", "Loch Ness monster", "Wild cat"], "The unicorn has been on Scottish royal symbols for hundreds of years."),
  b("In 1932, Australia sent soldiers with machine guns to fight ____.", "Emus|emu|big birds|birds", ["Kangaroos", "Rabbits", "Crocodiles", "Wild dogs", "Camels"], "The big birds were eating the wheat. The soldiers gave up and the emus won."),
  b("One of the top officers in the Norwegian King's Guard is a ____.", "Penguin|king penguin", ["Reindeer", "Polar bear", "Dog", "Horse", "Goat"], "Sir Nils Olav lives in Edinburgh Zoo and keeps getting promoted."),
  b("In World War II, one soldier in the Polish army was a ____.", "Bear|brown bear", ["Monkey", "Donkey", "Goat", "Camel", "Wolf"], "Wojtek the bear had his own rank and helped carry boxes of ammunition."),
  b("In 1966, the World Cup trophy was stolen. It was found by a ____.", "Dog", ["Taxi driver", "Fisherman", "Schoolboy", "Gardener", "Baker"], "A dog named Pickles found it in London, wrapped in newspaper."),
  b("Some turtles can breathe through their ____.", "Butt|bottom|butts|bum|ass|anus|rear|rear end|backside|behind|tail end|cloaca", ["Shell", "Feet", "Eyes", "Ears", "Neck"], "It helps them stay under water all winter without coming up."),
  b("An ostrich's eye is bigger than its ____.", "Brain", ["Heart", "Foot", "Egg", "Beak", "Stomach"], "Its eyes are about 5 cm wide, the biggest of any land animal."),
  b("Rats laugh when you ____ them.", "Tickle|tickling", ["Feed", "Wash", "Sing to", "Weigh", "Ignore"], "The laugh is too high for people to hear without a special microphone."),
  b("Male mice ____ to impress females.", "Sing|sing songs|sing to them", ["Dance", "Dig holes", "Fight cats", "Bring flowers", "Do backflips"], "The songs are too high for our ears."),
  b("Dolphins give each other ____.", "Names|a name|name|nicknames", ["Directions", "Haircuts", "Swimming lessons", "Fish on birthdays", "Kisses"], "Each dolphin has its own whistle, and friends copy it to call it."),
  b("A sloth can ____ longer than a dolphin.", "Hold its breath|hold breath|hold their breath|hold his breath|stay underwater|stay under water|not breathe", ["Swim", "Stay awake", "Remember faces", "Dance", "Whistle"], "By slowing its heart, a sloth can last up to 40 minutes under water."),
  b("A male gentoo penguin wins a female by giving her a ____.", "Pebble|stone|rock|small stone|nice stone|pebbles|stones|rocks", ["Fish", "Feather", "Snowball", "Shell", "Hug"], "Penguins build their nests from pebbles, so a good one is a great gift."),
  b("Cats cannot taste anything ____.", "Sweet|sugary|sweets|sugar", ["Salty", "Cold", "Sour", "Green", "Burnt"], "They lack the gene for it, so your cat does not care about your cake."),
  b("Farmers in Kenya keep elephants away with ____.", "Bees|bee|beehives|honey bees|chili|chilli|chili peppers|chilli peppers|pepper", ["Onions", "Mice", "Mirrors", "Scarecrows", "Lion statues"], "Elephants run from the sound of bees, so farmers hang hives on their fences."),
  b("On the Japanese island of Okunoshima, tourists come to see the wild ____.", "Rabbits|rabbit|bunnies|wild rabbits", ["Cats", "Monkeys", "Snakes", "Dolls", "Foxes"], "Nobody knows for sure how the rabbits got there."),
  b("Every year, the Thai city of Lopburi makes a huge buffet for its ____.", "Monkeys|monkey", ["Elephants", "Stray dogs", "Police officers", "Ghosts", "Taxi drivers"], "They get tons of fruit, because the monkeys bring in the tourists."),
  b("Pablo Escobar's escaped ____ now live wild in Colombia.", "Hippos|hippo|hippopotamus|hippopotamuses|hippopotami", ["Tigers", "Kangaroos", "Elephants", "Zebras", "Wolves"], "He bought four for his private zoo. Now there are about 200."),
  b("For almost 20 years, the honorary mayor of a town in Alaska was a ____.", "Cat", ["Moose", "Bear", "Six-year-old girl", "Snowman", "Parrot"], "Stubbs the cat had an office in the store and drank water from a glass."),
  b("Young goats pick up an ____ from their friends.", "Accent|accents", ["Allergy", "Enemy", "Itch", "Addiction to grass", "Attitude"], "Goats that grow up together start to sound the same."),

  // History
  b("In 1518, hundreds of people in the city of Strasbourg could not stop ____.", "Dancing|dance|to dance", ["Sneezing", "Singing", "Crying", "Sleeping", "Running"], "It went on for weeks, and nobody is sure why."),
  b("In 1962, a school in Tanzania had to close because students could not stop ____.", "Laughing|laugh|giggling", ["Dancing", "Sleeping", "Hiccuping", "Fighting", "Whistling"], "It started with three girls and spread to other villages for months."),
  b("In 1814, a wave of ____ ran through the streets of London.", "Beer", ["Milk", "Paint", "Olive oil", "Ink", "Hot soup"], "A giant tank broke at a brewery and more than a million liters came out."),
  b("In ancient Egypt, when a family's cat died, people shaved their ____.", "Eyebrows|eyebrow|brows", ["Heads", "Beards", "Legs", "Dogs", "Left arms"], "That is what the Greek writer Herodotus saw about 2,400 years ago."),
  b("The ancient Romans washed their clothes with ____.", "Urine|pee|piss|human urine|wee", ["Wine", "Olive oil", "Milk", "Sea salt", "Vinegar"], "Old urine turns into ammonia, which really does remove stains."),
  b("Before alarm clocks, some people in England were paid to wake workers by shooting ____ at their windows.", "Peas|dried peas|pea", ["Snowballs", "Corks", "Rice", "Marbles", "Arrows"], "The job was called knocker-up. Others used a very long stick."),
  b("In 1696, England made people pay a tax for their ____.", "Windows|window", ["Chairs", "Mirrors", "Doors", "Cats", "Umbrellas"], "Many people bricked up their windows, and you can still see it on old houses."),
  b("In 1698, the ruler of Russia put a tax on ____.", "Beards|beard|having a beard", ["Snow", "Fur hats", "Soup", "Tall people", "Bad singing"], "Peter the Great wanted Russians to look modern. If you paid, you got a beard token."),
  b("In 1925, a trickster sold ____ as scrap metal.", "The Eiffel Tower|eiffel tower|effel tower|eifel tower", ["The Titanic", "A train station", "A navy ship", "Tower Bridge", "The Louvre"], "Victor Lustig pretended to work for the government, and then he tried it again."),
  b("The first passengers in a hot air balloon were a sheep, a duck and a ____.", "Rooster|chicken|cock|hen", ["Pig", "Goat", "Prisoner", "French king", "Rabbit"], "They flew in France in 1783 in front of the king, and all three survived."),
  b("The first animals sent into space were ____.", "Fruit flies|flies|fruit fly|fly", ["Mice", "Dogs", "Monkeys", "Frogs", "Spiders"], "They went up on a rocket in 1947 and came back alive."),
  b("In World War II, an American scientist trained ____ to steer bombs.", "Pigeons|pigeon|doves", ["Dolphins", "Parrots", "Monkeys", "Owls", "Children"], "They pecked at a picture of the target. The army never used them."),
  b("In 1947, a famous computer stopped working because of a ____.", "Moth|bug|insect|butterfly", ["Mouse", "Coffee spill", "Snake", "Love letter", "Sandwich"], "Engineers taped the moth into their notebook and wrote \"first actual case of bug being found\"."),
  b("Between 1912 and 1948, you could win an Olympic medal for ____.", "Painting|art|poetry|music|literature|sculpture|architecture|writing|drawing|arts|poems", ["Chess", "Cooking", "Fishing", "Dancing", "Kite flying"], "There were medals for painting, music, writing, sculpture and buildings."),
  b("High heels were first worn by ____.", "Horse riders|riders|horsemen|horse rider|soldiers|men|cavalry|persian soldiers|persians|knights|warriors|persian men", ["Dancers", "Bakers", "Queens", "Short kings", "Sailors"], "Persian riders wore them to keep their feet in the stirrups."),
  b("Before rubber erasers, people used ____ to remove pencil marks.", "Bread|bread crumbs|breadcrumbs|a piece of bread", ["Cheese", "Wool", "Chalk", "Lemons", "Soap"], "Soft bread works well. An Englishman picked up rubber by mistake in 1770."),
  b("The Statue of Liberty started as an idea for ____.", "Egypt|the suez canal|suez canal|suez|port said", ["Greece", "London", "Brazil", "Istanbul", "Canada"], "The artist first planned a giant woman with a torch for the Suez Canal."),
  b("Parts of the Great Wall of China are held together with ____.", "Sticky rice|rice", ["Egg whites", "Honey", "Fish glue", "Camel milk", "Noodles"], "Builders mixed rice soup into the mortar, and it is still strong today."),

  // Jordan and the Arab world
  b("In Jordan's Black Desert, scientists found some 14,000-year-old ____.", "Bread|burnt bread|flatbread|bread crumbs|breadcrumbs|pita", ["Shoes", "Cheese", "Toys", "Candy", "Chewing gum"], "It is the oldest bread ever found, older than farming."),
  b("In 2012, a hotel in Amman set a world record with a giant ____.", "Falafel|falafel ball", ["Mansaf", "Kunafa", "Shawarma", "Teapot", "Argileh"], "It weighed almost 75 kg and was fried in one piece."),
  b("Aqaba has a military museum that is ____.", "Underwater|under water|under the sea|in the sea|under the red sea|under sea|in the water|in the red sea", ["Inside a plane", "Made of sand", "On a moving ship", "Only open at night", "Run by children"], "Tanks and a helicopter stand on the sea floor, and you visit them by diving."),
  b("In 2016, a huge platform hidden in Petra was found with the help of ____.", "Satellite photos|satellite|satellites|drones|drone|google earth|satellite images|satellite pictures|satellite imagery", ["A lost goat", "An old song", "A flood", "A treasure map", "Tourists"], "It is about as long as an Olympic pool, and people had walked past it for years."),
  b("In Saudi Arabia, camels were thrown out of a beauty contest because of ____.", "Botox|botox injections|plastic surgery|cosmetic surgery|fillers|filler|surgery", ["Fake eyelashes", "Bad breath", "Perfume", "Biting a judge", "Stage fright"], "The prizes are worth millions, so some owners cheat."),
  b("In the Gulf, racing camels are ridden by ____.", "Robots|robot|small robots|little robots", ["Grandfathers", "Monkeys", "Soldiers", "Acrobats", "Nobody"], "The owners drive next to the track and control the little robots by radio."),
  b("Australia has so many wild ____ that it has sold some to Arab countries.", "Camels|camel", ["Kangaroos", "Crocodiles", "Foxes", "Koalas", "Cats"], "They were brought there in the 1800s to carry goods across the desert."),
  b("About 800 years ago, the inventor Al-Jazari built a boat with four robot ____.", "Musicians|musician|band|music band|drummers|singers|a band", ["Fishermen", "Guards", "Cooks", "Camels", "Dancers"], "They played drums, a harp and a flute for guests at royal parties."),

  // Food and brands
  b("Cotton candy was invented by a ____.", "Dentist|dentists", ["Farmer", "Nun", "Tailor", "Barber", "Clown"], "William Morrison helped invent the machine in 1897. Good for business."),
  b("In the 1830s, Americans could buy ketchup as ____.", "Medicine|a medicine|drug|medication|medical pills|pills", ["Shampoo", "Paint", "Perfume", "Lipstick", "Glue"], "A doctor said tomatoes cure stomach problems, and soon there were tomato pills too."),
  b("An Italian bank gives farmers loans and keeps their ____ until they pay.", "Cheese|parmesan|parmesan cheese|cheeses|parmigiano|parmigiano reggiano", ["Family photos", "Tractors", "Cows", "Wedding rings", "Donkeys"], "The bank stores hundreds of thousands of wheels of Parmesan."),
  b("Before games, Nintendo sold ____.", "Playing cards|cards|card games|hanafuda|hanafuda cards|card", ["Umbrellas", "Soap", "Bicycles", "Candles", "Toothbrushes"], "It started in 1889 in Kyoto, more than 90 years before Super Mario."),
  b("Before sports cars, Lamborghini made ____.", "Tractors|tractor|farm tractors", ["Bicycles", "Shoes", "Coffee machines", "Trains", "Guns"], "He started making cars after an argument with Ferrari."),
  b("Play-Doh was first sold to clean ____.", "Wallpaper|wall paper|walls|wall", ["Teeth", "Shoes", "Carpets", "Ovens", "Horses"], "Homes heated with coal had dirty wallpaper. Then teachers gave it to children."),
  b("The Chupa Chups logo was drawn by ____.", "Salvador Dali|dali|salvador dalí|dalí", ["Pablo Picasso", "Walt Disney", "Coco Chanel", "A seven-year-old", "Andy Warhol"], "The famous painter drew it in about an hour in 1969."),
  b("The Frisbee got its name from a company that made ____.", "Pies|pie|cakes", ["Hats", "Plates", "Tires", "Pillows", "Dog food"], "Students threw the empty pie tins of the Frisbie Pie Company to each other."),
  b("In 1975, an American became a millionaire by selling ____ as pets.", "Rocks|rock|stones|stone|pet rocks|pet rock", ["Snails", "Potatoes", "Balloons", "Socks", "Ants"], "The Pet Rock came in a box with holes for air and a guide on how to train it."),
  b("In Japan, many families eat ____ at Christmas.", "KFC|fried chicken|chicken|kentucky|kentucky fried chicken", ["Popcorn", "Burgers", "Pancakes", "Ice cream soup", "Instant noodles"], "It comes from a KFC ad in the 1970s. People order weeks before."),

  // Inventions and the internet
  b("The first webcam in the world was pointed at a ____.", "Coffee pot|coffee machine|coffee maker|coffee|coffeepot|pot of coffee|coffee cup", ["Parking spot", "Goldfish", "Front door", "Sleeping student", "Clock"], "People at Cambridge wanted to know if there was coffee before walking over."),
  b("The first thing sold on eBay was a broken ____.", "Laser pointer|laser|laser pen", ["Guitar", "Umbrella", "Toaster", "Violin", "Watch"], "The buyer knew it was broken. He collected them."),
  b("The first video on YouTube was filmed at a ____.", "Zoo|the zoo", ["Birthday party", "School", "Wedding", "Gas station", "Gym"], "A 19-second clip of one of the founders talking about elephants."),
  b("The first text message ever sent said \"____\".", "Merry Christmas|marry christmas|happy christmas|mery christmas", ["Can you hear me", "Test", "Good morning", "Hello world", "Where are you"], "It was sent in the UK in December 1992."),
  b("The inventor of the telephone wanted people to answer it by saying \"____\".", "Ahoy|ahoy hoy|ahoy-hoy", ["Speak", "Good day", "I am here", "Who dares", "Peace"], "Alexander Graham Bell liked ahoy. Thomas Edison pushed for hello and won."),
  b("The first name of Google was ____.", "BackRub|back rub", ["SearchBoy", "FindIt", "WebSpider", "Askoo", "PageHunter"], "It checked the links that point back to a page. The name changed in 1997."),
  b("In his first game, Super Mario was called ____.", "Jumpman|jump man", ["Captain Pipe", "Mr. Mustache", "Red Hat", "Luigi", "Plumber Joe"], "That was in Donkey Kong in 1981, and his job was carpenter."),
  b("Iceland has an app that tells two people on a date if they are ____.", "Related|cousins|relatives|family|from the same family|cousin|siblings|related to each other", ["Boring", "Lying", "Too loud", "Both vegetarian", "In love"], "The country is so small that a date can turn out to be a cousin."),

  // Words and places
  b("The Canary Islands got their name from ____.", "Dogs|dog", ["Birds", "Sugar cane", "A queen", "Volcanoes", "Pirates"], "It comes from the Latin word for dog. The birds were named after the islands."),
  b("The name Canada comes from an old word that means ____.", "Village|a village|settlement|town", ["Cold land", "Big lake", "Maple tree", "Nothing here", "Bear"], "Local people were showing explorers the way to their village in 1535."),
  b("The word \"muscle\" comes from a Latin word that means little ____.", "Mouse|mice", ["Rock", "Fish", "Snake", "Hill", "Bread"], "Someone thought a moving muscle looks like a mouse under the skin."),
  b("The dot on top of the letter i is called a ____.", "Tittle", ["Dottle", "Pip", "Jotty", "Crumb", "Speckle"], "Yes, it has a name. The dot on the j has the same one."),
  b("Finland has a world championship in throwing ____.", "Phones|phone|mobile phones|cell phones|mobiles|mobile phone|cell phone|nokia|nokias|nokia phones", ["Snowballs", "Frying pans", "Fish", "Chairs", "Pancakes"], "It started in 2000. The best throws go farther than 100 meters."),
  b("In a famous race in Finland, men run while carrying their ____.", "Wives|wife|their wife", ["Mothers", "Fridges", "Dogs", "Boats", "Bosses"], "The winner gets his wife's weight in beer."),
  b("Every year in England, people run down a steep hill after a rolling ____.", "Cheese|wheel of cheese|cheese wheel", ["Tire", "Barrel", "Egg", "Pumpkin", "Watermelon"], "The cheese can reach over 100 km/h. The winner keeps it."),
  b("Wild ____ in England can belong to the King.", "Swans|swan", ["Horses", "Rabbits", "Foxes", "Owls", "Mushrooms"], "It is a very old rule about unmarked swans, from when they were eaten at feasts."),
  b("The Norwegian town of Rjukan put giant ____ on a mountain.", "Mirrors|mirror", ["Heaters", "Fans", "Slides", "Speakers", "Umbrellas"], "No sun reaches the town for half the year, so the mirrors send some down."),
  b("After a few months in space, astronauts come back ____.", "Taller|longer|tall", ["Younger", "Hairier", "Colorblind", "Left-handed", "Fatter"], "Without gravity the spine stretches by up to 5 cm. It shrinks again on Earth."),
  b("Newborn babies cry without ____.", "Tears|tear", ["Sound", "Air", "Reason", "Moving", "Opening their mouths"], "Real tears only start after a few weeks."),
  b("Humans are the only animals with a ____.", "Chin|chins", ["Belly button", "Nose bone", "Favorite color", "Little toe", "Neck"], "Even our closest relatives have none, and scientists still argue about why we do."),
  b("An Olympic gold medal is mostly made of ____.", "Silver", ["Copper", "Bronze", "Steel", "Tin", "Chocolate"], "Only a thin layer of about 6 grams on the outside is gold."),

  // More animals
  b("In the Amazon, butterflies drink the ____ of turtles.", "Tears|tear", ["Milk", "Blood", "Sweat", "Bath water", "Eggs"], "They need the salt in them, and the turtles don't seem to mind."),
  b("When it is in danger, the horned lizard shoots ____ from its eyes.", "Blood", ["Poison", "Ink", "Sand", "Milk", "Glue"], "It can hit something more than a meter away, and it tastes horrible to dogs."),
  b("A crocodile cannot stick out its ____.", "Tongue|tounge", ["Tail", "Stomach", "Neck", "Teeth", "Belly"], "A piece of skin holds it down in the mouth."),
  b("When some sea cucumbers are attacked, they throw out their ____.", "Guts|intestines|intestine|organs|insides|stomach|gut|internal organs", ["Skin", "Babies", "Teeth", "Eyes", "Arms"], "That confuses the enemy, and they grow new ones in a few weeks."),
  b("A woodpecker's tongue wraps around its ____.", "Skull|brain|head", ["Heart", "Neck", "Beak", "Eggs", "Feet"], "It is that long, and it may help to protect the head."),
  b("In 1945, a chicken named Mike became famous for living 18 months without a ____.", "Head", ["Beak", "Drink", "Feather", "Heart", "Owner"], "The farmer missed the brain stem, so Mike kept walking around. He even went on tour."),
  b("In 1963, France sent a ____ into space.", "Cat", ["Frog", "Duck", "Goat", "Poodle", "Snail"], "Félicette flew for 13 minutes and came back alive."),
  b("In the 1940s, 32 ____ got a medal for bravery.", "Pigeons|pigeon|birds", ["Cats", "Children", "Dogs", "Donkeys", "Dolphins"], "They carried messages in World War II and saved many lives."),

  // More history
  b("In old China, judges wore ____ to hide what they were thinking.", "Dark glasses|sunglasses|glasses|sun glasses|dark sunglasses", ["Masks", "Fake beards", "Big hats", "Face paint", "Veils"], "The glasses were made of smoky quartz, long before anyone wore them for the sun."),
  b("For hundreds of years, painters used a brown color made from real ____.", "Mummies|mummy|egyptian mummies|dead people|dead bodies", ["Chocolate", "Camel dung", "Tree roots", "Wild bears", "Tobacco"], "It was called mummy brown. Some painters stopped when they found out."),
  b("King Charles VI of France believed that he was made of ____.", "Glass", ["Gold", "Ice", "Paper", "Stone", "Sugar"], "He was afraid to break, so nobody was allowed to touch him."),
  b("When Julius Caesar was young, he was kidnapped by ____.", "Pirates|pirate", ["Monks", "Lions", "His uncle", "Farmers", "Egyptians"], "They wanted 20 talents of silver. He was insulted and told them to ask for 50."),
  b("In 1566, the astronomer Tycho Brahe lost part of his ____ in a sword fight.", "Nose", ["Ear", "Telescope", "Beard", "Foot", "Memory"], "He wore a metal one for the rest of his life."),
  b("When Albert Einstein died, a doctor secretly took his ____.", "Brain|eyes|eye", ["Violin", "Shoes", "Mustache", "Last letter", "Hands"], "He kept it in jars for years. The eyes were taken too."),
  b("In 1859, the US and Britain almost went to war over a dead ____.", "Pig", ["Horse", "Sailor", "Whale", "Cook", "Bear"], "An American shot it for eating his potatoes. The pig was the only victim."),
  b("In 1838, France attacked Mexico because of a wrecked ____.", "Pastry shop|bakery|cake shop|sweet shop|pastry store|pastry|bakery shop", ["Statue", "Wedding", "Ship", "Bridge", "Theater"], "A French baker wanted money for the damage. People call it the Pastry War."),
  b("In 1969, two countries in Central America went to war after a ____.", "Football match|soccer match|football game|soccer game|football|soccer|match|world cup match", ["Beauty contest", "Song contest", "Bad joke", "Horse race", "Broken phone call"], "They already had problems, and the World Cup qualifiers made it worse."),
  b("Between 1756 and 1823, Sweden banned ____ five times.", "Coffee|drinking coffee", ["Dancing", "Wigs", "Potatoes", "Swimming", "Snowmen"], "It never worked. Swedes are now among the biggest coffee drinkers in the world."),
  b("In early America, lobster was food for ____.", "Poor people|the poor|servants|prisoners|poor|slaves|poor families", ["Cats", "Presidents", "Horses", "Babies", "Pirates"], "There was so much of it on the beach that nobody wanted it."),
  b("In the 1630s, rich people in the Netherlands paid the price of a house for one ____.", "Tulip|flower|tulip bulb|tulips|bulb|flower bulb", ["Cow", "Mirror", "Cheese", "Parrot", "Hat"], "Prices went crazy for a while, and then crashed within days."),
  b("The treadmill was first used to punish ____.", "Prisoners|criminals|prisoner|inmates|criminal|thieves", ["Lazy students", "Soldiers", "Horses", "Bad cooks", "Late workers"], "In the 1800s, they had to walk on it for hours a day."),
  b("The Eiffel Tower was not torn down because it was useful as a ____.", "Radio antenna|antenna|radio tower|radio|radio mast|telegraph|antena|radio station", ["Lighthouse", "Clock", "Prison", "Water tower", "Hotel"], "It was only meant to stand for 20 years."),
  b("In World War II, British prisoners got Monopoly boxes with hidden ____.", "Maps|map|money|compasses|compass|tools|files|real money|escape maps", ["Chocolate", "Letters", "Knives", "Radios", "Photos"], "The maps, tools and real money helped them escape."),

  // More Jordan and the Arab world
  b("King Hussein of Jordan liked to talk to strangers around the world by ____.", "Radio|ham radio|amateur radio|radios", ["Fax", "Letter", "Payphone", "Pigeon", "Telegram"], "His radio name was JY1, and he once talked to an astronaut in space."),
  b("In 1996, the future King Abdullah II was in an episode of ____.", "Star Trek|star trek voyager|voyager|startrek", ["Friends", "The Simpsons", "Mr. Bean", "The X-Files", "Baywatch"], "He is a big fan. You can see him for a few seconds in Star Trek: Voyager."),
  b("The oldest known ____ in the world was built in Jordan more than 5,000 years ago.", "Dam|water dam|dams", ["School", "Swimming pool", "Prison", "Staircase", "Hotel"], "The Jawa Dam stands in the black desert, north of Azraq."),
  b("The oldest university that is still open was started by a ____.", "Woman|girl|lady|muslim woman|rich woman|young woman|female|women", ["Baker", "Pirate", "Shepherd", "Camel trader", "Blind man"], "Fatima al-Fihri started Al-Qarawiyyin in Morocco in the year 859."),
  b("The word \"alcohol\" comes from the Arabic word for ____.", "Eyeliner|kohl|kohol|eye makeup|makeup|eye liner|make up|kuhl|kuhul|kohl eyeliner", ["Headache", "Fire", "Medicine", "Grapes", "Mistake"], "Al-kuhl was the fine powder. Later the word was used for anything very pure."),
  b("In old Spain, an \"algebrista\" was someone who fixed ____.", "Broken bones|bones|bone", ["Clocks", "Roofs", "Shoes", "Marriages", "Teeth"], "Al-jabr means putting broken parts back together. The math word comes from it too."),
  b("In 2010, a hotel in Abu Dhabi got a vending machine for ____.", "Gold|gold bars|gold coins|gold bar", ["Perfume", "Falcons", "Caviar", "Dates", "Car keys"], "It sold small gold bars, and the price changed every few minutes."),
  b("About 3,100 years ago, the builders of the pharaohs' tombs held the first known ____.", "Strike|labor strike|workers strike|protest|work strike|labour strike", ["Lottery", "Beauty contest", "Marathon", "Cooking contest", "Talent show"], "Their food was late, so they sat down and refused to work."),
  b("Saudi Arabia is the biggest country without a ____.", "River|rivers|permanent river", ["Forest", "Train", "Lake", "Zoo", "Beach"], "There are only valleys that fill up after rain."),

  // More brands and inventions
  b("The microwave oven was invented after a ____ melted in an engineer's pocket.", "Chocolate bar|candy bar|chocolate|peanut bar|candy|bar of chocolate|snack bar|sweets", ["Candle", "Pen", "Lipstick", "Coin", "Cheese sandwich"], "He was standing next to a radar machine. Next he tried popcorn."),
  b("The Rubik's Cube was invented by a teacher of ____.", "Architecture|design|interior design|art|sculpture|arts", ["Math", "Chess", "Chemistry", "Kindergarten kids", "Magic"], "Ernő Rubik needed a month to solve his own cube."),
  b("Adidas and Puma were started by two ____ who could not stand each other.", "Brothers|brother|siblings", ["Goalkeepers", "Neighbors", "Priests", "Ex-husbands", "Twin sisters"], "They split in 1948, and their whole town had to choose a side."),
  b("The car brand Mercedes is named after a ____.", "Girl|daughter|little girl|woman|child|young girl|businessmans daughter|businessman's daughter", ["Horse", "River", "Ship", "Spanish city", "Star"], "Mercedes Jellinek was the daughter of a man who sold the cars."),
  b("In 1989, Pepsi got 17 old ____ from the Soviet Union as payment.", "Submarines|submarine|warships|ships|navy ships", ["Tanks", "Castles", "Rockets", "Circus bears", "Trains"], "Soviet money was no use abroad, so they paid in ships. Pepsi sold them as scrap."),
  b("The first thing the makers of Sony built was a bad ____.", "Rice cooker|rice maker|cooker", ["Hair dryer", "Toaster", "Umbrella", "Piano", "Washing machine"], "The rice came out raw or burnt almost every time."),
  b("Before cars, the Toyota family made machines for ____.", "Weaving|looms|fabric|cloth|textiles|making cloth|sewing|weaving cloth|textile|clothes", ["Ice cream", "Printing money", "Farming rice", "Hospitals", "Making noodles"], "Selling the design of their loom helped to pay for the first car."),
  b("Long before cars, Peugeot made ____ grinders.", "Coffee|pepper|salt|coffee bean|spice", ["Bone", "Tobacco", "Chalk", "Sugar", "Gold"], "The lion logo was first used on their saws. They still make pepper grinders."),
  b("Nokia started in 1865. Its first product was ____.", "Paper|wood pulp|pulp|paper pulp|toilet paper|wood", ["Fish", "Candles", "Cheese", "Clocks", "Skis"], "It got its name from the town in Finland where it had a factory."),
  b("Bubble wrap was first meant to be ____.", "Wallpaper|wall paper|wall covering|wall decoration", ["A toy", "A mattress", "A raincoat", "A shower curtain", "Dog food packs"], "Two inventors glued shower curtains together in 1957. Nobody wanted it on the wall."),
  b("Barbie and Ken are named after the inventor's two ____.", "Children|kids|son and daughter|daughter and son|child", ["Cats", "Neighbors", "Teachers", "Best friends", "Grandparents"], "So the famous couple are really brother and sister."),
  b("The programming language Python is named after a ____.", "Comedy show|tv show|comedy group|monty python|comedy|comedians|tv series|british comedy|show|comedy series", ["Snake", "Video game", "Restaurant", "Cat", "Rock band"], "Its creator was reading Monty Python scripts and wanted a short, strange name."),
  b("Bluetooth is named after a ____.", "King|viking|viking king|danish king|king harald|harald|harald bluetooth", ["Fish", "Pirate", "Dentist", "Candy", "Blueberry"], "King Harald Bluetooth united Denmark, like the technology unites devices."),
  b("The first basketball hoops were ____.", "Peach baskets|fruit baskets|baskets|peach basket|wooden baskets|basket", ["Fishing nets", "Car tires", "Hats", "Flower pots", "Bird cages"], "Someone had to climb up and get the ball after every point."),
  b("The fortune cookie does not come from China, but from ____.", "Japan", ["India", "Korea", "Mexico", "Turkey", "Vietnam"], "A cookie like it was made in Kyoto in the 1800s. It became famous in California."),

  // Movies and space
  b("The blood in the old movie Psycho was really ____.", "Chocolate syrup|chocolate|chocolate sauce|chocolate milk|syrup", ["Ketchup", "Tomato soup", "Red wine", "Coffee", "Paint"], "The movie is black and white, so only the thickness mattered."),
  b("The T. rex roar in Jurassic Park is partly the scream of a baby ____.", "Elephant", ["Pig", "Human", "Camel", "Seal", "Donkey"], "They mixed it with a tiger, a lion and an alligator."),
  b("The voice of Chewbacca in Star Wars is mostly made of ____.", "Bears|bear|bear sounds|walrus|lion|badger", ["Camels", "Snoring men", "Old engines", "Cows", "Whales"], "Four bears were recorded, plus a badger, a lion, a seal and a walrus."),
  b("The first words Mickey Mouse ever said were \"____\".", "Hot dogs|hot dog|hotdogs|hotdog", ["Oh boy", "Hello, Minnie", "Look at me", "Cheese, please", "Good evening"], "He was selling them at a fair in a cartoon from 1929."),
  b("The Cookie Monster's real name is ____.", "Sid|sidney", ["Bob", "Carl", "Gary", "Larry", "Oscar"], "He says that he was called Sid before he ate his first cookie."),
  b("In 1971, an astronaut played ____ on the Moon.", "Golf|golf balls", ["Chess", "Football", "The guitar", "Frisbee", "Hide and seek"], "Alan Shepard hit two balls with a golf club he had made himself."),
  b("In 1965, an astronaut secretly took a ____ into space.", "Sandwich|corned beef sandwich|beef sandwich", ["Kitten", "Love letter", "Cigar", "Teddy bear", "Hamburger"], "The crumbs flew everywhere, and NASA was not happy."),
  b("Scientists think that it rains ____ on Neptune.", "Diamonds|diamond", ["Gold", "Glass", "Fire", "Salt", "Iron"], "Deep inside, the pressure is strong enough to turn carbon into diamonds."),
  b("Astronauts said that moon dust smells like ____.", "Gunpowder|burnt gunpowder|gun powder|fireworks|gunfire|gun smoke", ["Wet dog", "Cinnamon", "Old books", "Burnt toast", "Cheese"], "They smelled it on their suits after they closed the door."),
  b("In December 1965, two astronauts played \"____\" in space.", "Jingle Bells|jingle bell", ["Happy Birthday", "Yesterday", "Fly Me to the Moon", "La Bamba", "Twinkle Twinkle"], "They had hidden a harmonica and little bells. First they reported a UFO: Santa."),
];
