// Server-only: never import this from client code, or players could read the answers.
// Each answer is "Canonical|alias|alias".

export interface OpenQuestion {
  prompt: string;
  /** Optional: "Canonical|alias" entries, only used to treat aliases as the same answer. */
  answers?: readonly string[];
}

const list = (text: string): string[] => text.split(",").map((s) => s.trim());

const LISTED: readonly OpenQuestion[] = [
  {
    prompt: "Name a country in Africa",
    answers: list(
      "Algeria, Angola, Benin, Botswana, Burkina Faso, Burundi, Cameroon, Cape Verde|Cabo Verde, Central African Republic, Chad, Comoros, Democratic Republic of the Congo|DR Congo|DRC, Republic of the Congo|Congo, Djibouti, Egypt, Equatorial Guinea, Eritrea, Eswatini|Swaziland, Ethiopia, Gabon, Gambia, Ghana, Guinea, Guinea-Bissau, Ivory Coast|Cote d'Ivoire, Kenya, Lesotho, Liberia, Libya, Madagascar, Malawi, Mali, Mauritania, Mauritius, Morocco, Mozambique, Namibia, Niger, Nigeria, Rwanda, Sao Tome and Principe, Senegal, Seychelles, Sierra Leone, Somalia, South Africa, South Sudan, Sudan, Tanzania, Togo, Tunisia, Uganda, Zambia, Zimbabwe",
    ),
  },
  {
    prompt: "Name a country in Europe",
    answers: list(
      "Albania, Andorra, Austria, Belarus, Belgium, Bosnia and Herzegovina|Bosnia, Bulgaria, Croatia, Cyprus, Czech Republic|Czechia, Denmark, Estonia, Finland, France, Germany, Greece, Hungary, Iceland, Ireland, Italy, Kosovo, Latvia, Liechtenstein, Lithuania, Luxembourg, Malta, Moldova, Monaco, Montenegro, Netherlands|Holland, North Macedonia|Macedonia, Norway, Poland, Portugal, Romania, Russia, San Marino, Serbia, Slovakia, Slovenia, Spain, Sweden, Switzerland, Turkey|Turkiye, Ukraine, United Kingdom|UK|Britain|Great Britain|England, Vatican City|Vatican",
    ),
  },
  {
    prompt: "Name an Arab country",
    answers: list(
      "Algeria, Bahrain, Comoros, Djibouti, Egypt, Iraq, Jordan, Kuwait, Lebanon, Libya, Mauritania, Morocco, Oman, Palestine, Qatar, Saudi Arabia|Saudi|KSA, Somalia, Sudan, Syria, Tunisia, United Arab Emirates|UAE|Emirates, Yemen",
    ),
  },
  {
    prompt: "Name a city in Jordan",
    answers: list(
      "Amman, Zarqa|Az Zarqa, Irbid, Aqaba, Salt|As Salt|Al Salt, Madaba, Jerash, Mafraq, Karak|Al Karak, Tafilah|Tafila, Ma'an|Maan, Ajloun|Ajlun, Ramtha|Ar Ramtha, Russeifa|Rusaifa, Fuheis, Sahab, Petra|Wadi Musa",
    ),
  },
  {
    prompt: "Name a fruit",
    answers: list(
      "Apple|apples, Banana|bananas, Orange|oranges, Mango|mangoes, Strawberry|strawberries, Watermelon, Melon|cantaloupe, Grape|grapes, Pineapple, Peach|peaches, Pear|pears, Cherry|cherries, Kiwi, Lemon, Lime, Apricot, Plum, Fig|figs, Date|dates, Pomegranate, Guava, Papaya, Coconut, Avocado, Tomato, Blueberry|blueberries, Raspberry|raspberries, Blackberry, Grapefruit, Tangerine|mandarin|clementine, Lychee, Passion fruit, Dragon fruit, Persimmon, Quince, Mulberry, Cranberry, Jackfruit, Nectarine, Olive",
    ),
  },
  {
    prompt: "Name a vegetable",
    answers: list(
      "Carrot|carrots, Potato|potatoes, Onion, Garlic, Cucumber, Lettuce, Cabbage, Spinach, Broccoli, Cauliflower, Eggplant|aubergine, Zucchini|courgette, Pepper|bell pepper|capsicum, Tomato, Okra|bamia, Peas|pea, Beans|green beans, Corn|maize, Pumpkin, Radish, Turnip, Beetroot|beet, Celery, Leek, Mushroom, Kale, Parsley, Molokhia|mulukhiyah, Artichoke, Asparagus, Sweet potato",
    ),
  },
  {
    prompt: "Name an animal that lays eggs",
    answers: list(
      "Chicken|hen, Duck, Goose, Turkey, Eagle, Hawk, Falcon, Owl, Pigeon|dove, Parrot, Penguin, Ostrich, Peacock, Flamingo, Swan, Crow, Sparrow, Snake, Crocodile|alligator, Lizard, Turtle|tortoise, Frog, Toad, Fish, Shark, Salmon, Octopus, Squid, Crab, Lobster, Shrimp, Spider, Scorpion, Ant, Bee, Butterfly, Mosquito, Fly, Snail, Platypus, Echidna, Chameleon, Seahorse, Dinosaur, Quail, Emu",
    ),
  },
  {
    prompt: "Name a car brand",
    answers: list(
      "Toyota, Honda, Nissan, Mazda, Mitsubishi, Subaru, Suzuki, Lexus, Infiniti, Hyundai, Kia, Genesis, BMW, Mercedes|Mercedes Benz|Benz, Audi, Volkswagen|VW, Porsche, Opel, Ford, Chevrolet|Chevy, GMC, Cadillac, Dodge, Chrysler, Jeep, Tesla, Lincoln, Ferrari, Lamborghini|Lambo, Maserati, Fiat, Alfa Romeo, Bugatti, Peugeot, Renault, Citroen, Volvo, Saab, Skoda, Seat, Land Rover|Range Rover, Jaguar, Mini|Mini Cooper, Bentley, Rolls Royce, Aston Martin, McLaren, BYD, Geely, Chery, MG, Changan, Lucid, Rivian, Daihatsu, Isuzu, Acura, Buick, Hummer, Dacia",
    ),
  },
  {
    prompt: "Name a sport played with a ball",
    answers: list(
      "Football|soccer, American football, Basketball, Volleyball, Handball, Tennis, Table tennis|ping pong, Badminton, Baseball, Softball, Cricket, Golf, Rugby, Hockey|field hockey, Water polo, Polo, Squash, Padel, Bowling, Billiards|pool|snooker, Lacrosse, Netball, Dodgeball, Futsal, Croquet, Pickleball, Beach volleyball",
    ),
  },
  {
    prompt: "Name a planet in our solar system",
    answers: list("Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune"),
  },
  {
    prompt: "Name a color of the rainbow",
    answers: list("Red, Orange, Yellow, Green, Blue, Indigo, Violet|purple"),
  },
  {
    prompt: "Name a chemical element",
    answers: list(
      "Hydrogen, Helium, Lithium, Beryllium, Boron, Carbon, Nitrogen, Oxygen, Fluorine, Neon, Sodium, Magnesium, Aluminium|aluminum, Silicon, Phosphorus, Sulfur|sulphur, Chlorine, Argon, Potassium, Calcium, Titanium, Chromium, Manganese, Iron, Cobalt, Nickel, Copper, Zinc, Arsenic, Bromine, Krypton, Silver, Tin, Iodine, Xenon, Barium, Tungsten, Platinum, Gold, Mercury, Lead, Uranium, Plutonium, Radium, Radon",
    ),
  },
  {
    prompt: "Name a month with 31 days",
    answers: list("January, March, May, July, August, October, December"),
  },
];

// Closed categories: the list is complete enough that an unlisted answer starts rejected.
// The leader can still include a valid answer that is missing.
const closed = (prompt: string, text: string): OpenQuestion => ({ prompt, answers: list(text) });

const CLOSED: readonly OpenQuestion[] = [
  closed("Name a country in Asia", "Afghanistan, Armenia, Azerbaijan, Bahrain, Bangladesh, Bhutan, Brunei, Cambodia, China, Cyprus, Georgia, India, Indonesia, Iran, Iraq, Israel, Japan, Jordan, Kazakhstan, Kuwait, Kyrgyzstan, Laos, Lebanon, Malaysia, Maldives, Mongolia, Myanmar|Burma, Nepal, North Korea, Oman, Pakistan, Palestine, Philippines, Qatar, Russia, Saudi Arabia|Saudi|KSA, Singapore, South Korea|Korea, Sri Lanka, Syria, Taiwan, Tajikistan, Thailand, Timor-Leste|East Timor, Turkey|Turkiye, Turkmenistan, United Arab Emirates|UAE|Emirates, Uzbekistan, Vietnam, Yemen"),
  closed("Name a country in South America", "Argentina, Bolivia, Brazil, Chile, Colombia, Ecuador, Guyana, Paraguay, Peru, Suriname, Uruguay, Venezuela"),
  closed("Name a capital city", "Abu Dhabi, Abuja, Accra, Addis Ababa, Algiers, Amman, Ankara, Athens, Baghdad, Bangkok, Beijing, Beirut, Berlin, Bern, Bogota, Brasilia, Brussels, Bucharest, Budapest, Buenos Aires, Cairo, Canberra, Caracas, Copenhagen, Damascus, Dhaka, Doha, Dublin, Havana, Helsinki, Islamabad, Jakarta, Jerusalem, Kabul, Kampala, Khartoum, Kiev|Kyiv, Kuala Lumpur, Kuwait City, Lima, Lisbon, London, Madrid, Manama, Manila, Mexico City, Moscow, Muscat, Nairobi, New Delhi|Delhi, Oslo, Ottawa, Paris, Prague, Pyongyang, Rabat, Reykjavik, Riyadh, Rome, Santiago, Seoul, Singapore, Stockholm, Taipei, Tehran, Tokyo, Tripoli, Tunis, Vienna, Warsaw, Washington|Washington DC, Wellington, Zagreb"),
  closed("Name a country that starts with the letter S", "Samoa, San Marino, Saudi Arabia|Saudi|KSA, Senegal, Serbia, Seychelles, Sierra Leone, Singapore, Slovakia, Slovenia, Solomon Islands, Somalia, South Africa, South Korea|Korea, South Sudan, Spain, Sri Lanka, Sudan, Suriname, Sweden, Switzerland, Syria"),
  closed("Name a country that has won the World Cup", "Argentina, Brazil, England, France, Germany, Italy, Spain, Uruguay"),
  closed("Name an ocean or a sea", "Pacific, Atlantic, Indian, Arctic, Southern, Mediterranean, Red Sea|Red, Dead Sea|Dead, Black Sea|Black, Caspian, Caribbean, Arabian Sea|Arabian, North Sea|North, Baltic, Persian Gulf|Gulf, Aegean, Adriatic, South China Sea, Yellow Sea, Coral Sea, Sea of Galilee"),
  closed("Name a language", "Arabic, English, French, Spanish, German, Italian, Portuguese, Russian, Chinese|Mandarin, Cantonese, Japanese, Korean, Hindi, Urdu, Bengali, Turkish, Persian|Farsi, Hebrew, Greek, Dutch, Swedish, Norwegian, Danish, Finnish, Polish, Czech, Hungarian, Romanian, Ukrainian, Thai, Vietnamese, Indonesian, Malay, Swahili, Tamil, Punjabi, Kurdish, Latin"),
  closed("Name a currency", "Dollar|US dollar|USD, Euro|EUR, Pound|British pound|sterling|GBP, Yen|JPY, Yuan|Renminbi|RMB, Dinar|Jordanian dinar|JOD, Riyal|Saudi riyal, Dirham|UAE dirham, Rupee|Indian rupee, Won|Korean won, Franc|Swiss franc, Lira|Turkish lira, Peso, Ruble|Rouble, Real|Brazilian real, Rand, Krona, Krone, Zloty, Shekel, Baht, Ringgit, Rial|Iranian rial, Egyptian pound, Lebanese pound, Kuwaiti dinar|KWD, Bahraini dinar"),
  closed("Name a day of the week", "Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday"),
  closed("Name a month of the year", "January, February, March, April, May, June, July, August, September, October, November, December"),
  closed("Name a color", "Red, Orange, Yellow, Green, Blue, Purple, Pink, Brown, Black, White, Gray|Grey, Gold, Silver, Turquoise, Cyan, Magenta, Maroon, Navy, Beige, Cream, Violet, Indigo, Teal, Lime, Olive, Lavender, Peach, Coral, Burgundy, Bronze, Khaki, Mint, Tan, Crimson, Scarlet, Azure"),
  closed("Name a shape", "Circle, Square, Triangle, Rectangle, Oval, Star, Heart, Diamond, Pentagon, Hexagon, Octagon, Heptagon, Crescent, Cube, Sphere, Cone, Cylinder, Pyramid, Rhombus, Trapezoid|Trapezium, Parallelogram, Semicircle, Cross, Arrow, Prism"),
  closed("Name a number between 1 and 20", "1|one, 2|two, 3|three, 4|four, 5|five, 6|six, 7|seven, 8|eight, 9|nine, 10|ten, 11|eleven, 12|twelve, 13|thirteen, 14|fourteen, 15|fifteen, 16|sixteen, 17|seventeen, 18|eighteen, 19|nineteen, 20|twenty"),
  closed("Name a school subject", "Math|Mathematics|Maths, Arabic, English, Science, Physics, Chemistry, Biology, History, Geography, Art, Music, Physical Education|PE|Sports, Computer Science|Computers|ICT|IT, Religion|Islamic Studies|Islamic Education, French, German, Spanish, Civics, Social Studies, Drama, Economics, Philosophy, Literature, Technology, Algebra, Geometry, Calculus, Statistics, Health"),
  closed("Name a programming language", "Python, Java, JavaScript|JS, TypeScript, C, C++|Cpp, C#|C sharp, Go|Golang, Rust, Ruby, PHP, Swift, Kotlin, Dart, Scala, R, MATLAB, Perl, Lua, Haskell, SQL, HTML, CSS, Bash, Assembly, Visual Basic, Objective-C, Julia, Fortran, COBOL, Scratch, Prolog, Lisp, Elixir"),
  closed("Name a social media app", "Facebook, Instagram, TikTok, Snapchat, Twitter|X, YouTube, WhatsApp, Telegram, LinkedIn, Pinterest, Reddit, Discord, Threads, Tumblr, BeReal, Twitch, Messenger, WeChat, Signal, Clubhouse, Quora, Likee, Kik"),
  closed("Name a messaging app", "WhatsApp, Telegram, Messenger|Facebook Messenger, Signal, iMessage, Snapchat, Viber, WeChat, Line, Discord, Skype, Instagram, Slack, Teams|Microsoft Teams, SMS|Messages, Kik, Zoom, Google Chat, Threema"),
  closed("Name a phone brand", "Apple|iPhone, Samsung, Huawei, Xiaomi, Oppo, Vivo, OnePlus, Google|Pixel, Nokia, Sony, Motorola, LG, Realme, Honor, Tecno, Infinix, Asus, HTC, BlackBerry, Lenovo, ZTE, Nothing, Itel, Meizu"),
  closed("Name a streaming service", "Netflix, Disney Plus|Disney+, Amazon Prime|Prime Video|Prime, YouTube, Shahid, Spotify, Apple TV|Apple TV Plus, Hulu, HBO Max|Max|HBO, Paramount Plus|Paramount+, Peacock, Anghami, Crunchyroll, Twitch, OSN, Deezer, Tidal, Apple Music, SoundCloud, Starz, Viu, Hotstar"),
  closed("Name a musical instrument", "Piano, Guitar, Violin, Drums, Flute, Trumpet, Saxophone, Cello, Harp, Clarinet, Oud, Qanun, Ney, Darbuka|Doumbek|Tabla, Accordion, Trombone, Harmonica, Bass, Bass guitar, Ukulele, Banjo, Xylophone, Keyboard|Synthesizer|Synth, Tambourine, Organ, Oboe, Bagpipes, Tuba, Piccolo, Mandolin, Bongo, Triangle, Cymbals, Violin, Viola, Bouzouki, Santur, Sitar, Recorder, Kazoo, Maracas, Bassoon, Horn|French horn, Saz|Buzuq, Mizmar, Rebab"),
  closed("Name a Pixar movie", "Toy Story, A Bug's Life, Monsters Inc|Monsters Incorporated, Finding Nemo, The Incredibles|Incredibles, Cars, Ratatouille, WALL-E|Wall E, Up, Brave, Monsters University, Inside Out, The Good Dinosaur, Finding Dory, Coco, Onward, Soul, Luca, Turning Red, Lightyear, Elemental, Toy Story 2, Toy Story 3, Toy Story 4, Cars 2, Cars 3, Incredibles 2, Elio"),
  closed("Name a Disney movie", "Snow White, Pinocchio, Fantasia, Dumbo, Bambi, Cinderella, Alice in Wonderland, Peter Pan, Lady and the Tramp, Sleeping Beauty, 101 Dalmatians, The Sword in the Stone, The Jungle Book|Jungle Book, The Aristocats|Aristocats, Robin Hood, The Little Mermaid|Little Mermaid, Beauty and the Beast, Aladdin, The Lion King|Lion King, Pocahontas, The Hunchback of Notre Dame|Hunchback, Hercules, Mulan, Tarzan, Lilo and Stitch, Treasure Planet, Brother Bear, Home on the Range, Chicken Little, Meet the Robinsons, Bolt, The Princess and the Frog|Princess and the Frog, Tangled, Winnie the Pooh, Wreck-It Ralph, Frozen, Big Hero 6, Zootopia|Zootropolis, Moana, Raya and the Last Dragon, Encanto, Strange World, Wish, Frozen 2, Maleficent, Mary Poppins, Pete's Dragon, Enchanted, Cruella, Oliver and Company, The Rescuers, The Fox and the Hound, The Black Cauldron, The Great Mouse Detective, Atlantis, Emperor's New Groove|The Emperor's New Groove"),
  closed("Name a type of pasta", "Spaghetti, Penne, Fusilli, Macaroni, Lasagna|Lasagne, Ravioli, Tortellini, Fettuccine, Linguine, Tagliatelle, Rigatoni, Farfalle|Bow tie, Orzo, Gnocchi, Cannelloni, Capellini|Angel hair, Pappardelle, Ziti, Vermicelli, Conchiglie|Shells, Rotini, Orecchiette, Bucatini, Manicotti, Cavatappi, Ditalini, Tortelloni, Paccheri"),
  closed("Name a pizza topping", "Cheese|Mozzarella, Pepperoni, Mushrooms|Mushroom, Olives|Olive, Onions|Onion, Peppers|Bell pepper|Green pepper, Tomato|Tomatoes, Sausage, Ham, Bacon, Pineapple, Chicken, Beef, Basil, Corn|Sweetcorn, Spinach, Garlic, Anchovies, Jalapenos|Jalapeno, Tuna, Salami, Eggplant, Artichoke, Feta, Parmesan, Oregano, Arugula|Rocket, Zucchini, Sausages, Meatballs, Egg, Shrimp, Ranch, BBQ sauce|BBQ, Chili|Chilli, Pesto, Ricotta, Cheddar, Beef bacon, Turkey, Hot dog"),
  closed("Name a nut", "Almond, Walnut, Cashew, Pistachio, Peanut, Hazelnut, Pecan, Macadamia, Brazil nut, Chestnut, Pine nut, Coconut, Acorn, Kola nut, Betel nut, Tiger nut"),
  closed("Name a spice", "Cinnamon, Cumin, Turmeric, Paprika, Pepper|Black pepper, Cardamom, Cloves|Clove, Nutmeg, Ginger, Saffron, Coriander, Sumac, Za'atar|Zaatar, Chili|Chilli|Chili powder, Cayenne, Allspice|Seven spice, Fennel, Mustard, Fenugreek, Star anise|Anise, Vanilla, Mace, Caraway, Curry|Curry powder, Garlic powder, Oregano, Thyme, Basil, Rosemary, Mint, Parsley, Bay leaf, Dill, Sage, Tarragon, Salt, Garam masala, Mahlab, Nigella|Black seed"),
  closed("Name a berry", "Strawberry, Blueberry, Raspberry, Blackberry, Cranberry, Gooseberry, Mulberry, Elderberry, Boysenberry, Goji berry|Goji, Acai, Currant|Blackcurrant|Redcurrant, Lingonberry, Cloudberry, Huckleberry, Juniper berry, Grape|Grapes, Bilberry, Loganberry, Barberry, Tayberry"),
  closed("Name a hot drink", "Tea, Coffee, Hot chocolate|Cocoa, Latte, Cappuccino, Espresso, Americano, Mocha, Macchiato, Turkish coffee|Arabic coffee, Green tea, Herbal tea, Chai|Masala chai, Sahlab|Salep, Mint tea, Black tea, Matcha, Flat white, Cortado, Hot milk, Karak, Hot toddy, Sage tea, Ginger tea, Anise tea, Chamomile|Camomile, Hot apple cider|Cider, Hibiscus, Lemon tea, Nescafe, Yerba mate|Mate"),
  closed("Name a soft drink brand", "Coca-Cola|Coke|Coca Cola, Pepsi, Sprite, Fanta, 7 Up|7up|Seven Up, Mountain Dew, Dr Pepper, Mirinda, Schweppes, Red Bull, Monster, Rani, Miranda, RC Cola, Canada Dry, Mello Yello, Sunkist, Fresca, Tango, Vimto, Irn-Bru|Irn Bru, Lipton, Nestea, Barbican, Pepsi Max, Coke Zero, Diet Coke, Sunny Delight, Lilt, A&W|A and W, Fuze Tea, Lucozade, Shani, Evian"),
  closed("Name a fast food restaurant", "McDonald's|McDonalds|Mcdonald, Burger King, KFC|Kentucky Fried Chicken, Subway, Pizza Hut, Domino's|Dominos, Papa John's|Papa Johns, Hardee's|Hardees, Wendy's|Wendys, Taco Bell, Starbucks, Popeyes, Shake Shack, Five Guys, Dunkin|Dunkin Donuts|Dunkin' Donuts, Little Caesars, Chipotle, Arby's|Arbys, Sonic, In-N-Out|In N Out, Jollibee, Carl's Jr|Carls Jr, White Castle, Dairy Queen, Panda Express, Chick-fil-A|Chickfila, Krispy Kreme, Tim Hortons, Nando's|Nandos, Wingstop, Fatburger, Zaatar w Zeit, Kudu, Al Baik|Albaik, Herfy, Hamburger Hut, Papa Murphy's, Quiznos, Jack in the Box, Cinnabon, Baskin Robbins, Texas Chicken, Operation Falafel, Hashem, Pizza Express, Pret, Greggs, Gourmet Burger Kitchen, Cheesecake Factory"),
  closed("Name a farm animal", "Cow, Pig, Sheep, Goat, Chicken, Horse, Donkey, Duck, Turkey, Goose, Rooster, Bull, Lamb, Camel, Rabbit, Llama, Alpaca, Ox, Hen, Calf, Piglet, Foal, Mule, Turkey, Bee, Dog, Cat, Buffalo|Water buffalo, Yak, Ostrich, Quail, Pigeon, Emu, Guinea fowl, Ram, Ewe, Sow"),
  closed("Name a type of weather", "Sunny, Rainy|Rain, Cloudy|Clouds, Windy|Wind, Snowy|Snow, Stormy|Storm, Foggy|Fog, Hail, Thunder, Lightning, Drizzle, Sleet, Hot, Cold, Humid, Misty|Mist, Overcast, Freezing, Tornado, Hurricane, Heatwave|Heat wave, Blizzard, Cyclone, Monsoon, Typhoon, Frost, Breezy|Breeze, Clear, Muggy, Dusty|Sandstorm|Dust storm, Rainbow, Thunderstorm, Flood, Drought, Gale, Shower|Showers, Sunshine, Dry, Warm, Cool, Chilly, Partly cloudy"),
  closed("Name a martial art", "Karate, Judo, Taekwondo, Kung Fu, Boxing, Jiu-Jitsu|Jiu Jitsu|Jujitsu|Brazilian Jiu-Jitsu|BJJ, Muay Thai|Thai boxing, Kickboxing, Aikido, Wrestling, Capoeira, Krav Maga, Sumo, Kendo, Tai Chi, Wing Chun, Hapkido, MMA|Mixed martial arts, Sambo, Savate, Jeet Kune Do, Ninjutsu, Kalaripayattu, Silat, Fencing, Wushu, Kyokushin, Systema, Kenpo, Escrima|Arnis"),
  closed("Name a winter sport", "Skiing|Ski, Snowboarding, Ice skating|Skating, Ice hockey|Hockey, Curling, Bobsled|Bobsleigh, Luge, Skeleton, Figure skating, Speed skating, Biathlon, Ski jumping, Cross-country skiing, Sledding|Sledging, Snowshoeing, Ice climbing, Snowmobiling, Nordic combined, Freestyle skiing, Alpine skiing, Ice fishing, Tobogganing, Snowball fight"),
  closed("Name a computer part", "CPU|Processor, GPU|Graphics card|Video card, RAM|Memory, Motherboard|Mainboard, Hard drive|Hard disk|HDD, SSD|Solid state drive, Power supply|PSU, Fan|Cooling fan, Case|Tower, Monitor|Screen|Display, Keyboard, Mouse, Webcam, Speakers, Microphone|Mic, Heat sink|Heatsink, Sound card, Network card|Ethernet card|NIC, USB, Cable, Battery, Touchpad|Trackpad, Optical drive|DVD drive|CD drive, Printer, Router, Headset|Headphones, Cooler, Chipset, BIOS, Motherboard battery, Thermal paste, Port, HDMI, Heat pipe, Expansion card"),
  closed("Name a mode of transport", "Car, Bus, Train, Plane|Airplane|Aeroplane|Aircraft, Bicycle|Bike, Motorcycle|Motorbike, Boat, Ship, Taxi|Cab, Metro|Subway|Underground, Tram, Helicopter, Scooter, Truck|Lorry, Van, Ferry, Walking|Walk, Rocket, Skateboard, Horse, Camel, Donkey, Hot air balloon|Balloon, Submarine, Yacht, Canoe|Kayak, Cable car, Tuktuk|Tuk-tuk, Rickshaw, Segway, Jet ski, Hoverboard, Limousine|Limo, Minibus, Monorail, Sailboat, Ambulance, Rollerblades|Roller skates, Electric scooter, Uber, Careem, Jeep, Pickup, Tractor, Glider, Zeppelin|Blimp, Sled, Raft, Gondola, Funicular, Spaceship|Space shuttle"),
  closed("Name a room in a house", "Kitchen, Bedroom, Bathroom|Toilet|Restroom, Living room|Lounge|Sitting room, Dining room, Garage, Attic|Loft, Basement|Cellar, Hallway|Corridor|Hall, Balcony, Laundry room|Laundry, Study|Office, Garden|Yard, Pantry, Nursery, Guest room|Spare room, Terrace|Patio, Porch, Closet|Wardrobe, Playroom, Storage room|Storeroom, Entrance|Foyer|Lobby, Roof|Rooftop, Library, Gym, Cinema room|Home theater, Utility room, Master bedroom, Stairs|Staircase, Majlis|Diwan, Courtyard, Sunroom, Conservatory, Den"),
  closed("Name a part of the body", "Head, Hair, Face, Eye|Eyes, Ear|Ears, Nose, Mouth, Lips|Lip, Tongue, Teeth|Tooth, Neck, Shoulder|Shoulders, Arm|Arms, Elbow, Wrist, Hand|Hands, Finger|Fingers, Thumb, Chest, Back, Stomach|Belly|Tummy, Waist, Hip|Hips, Leg|Legs, Knee|Knees, Ankle, Foot|Feet, Toe|Toes, Heel, Skin, Brain, Heart, Lungs|Lung, Liver, Kidney|Kidneys, Bone|Bones, Muscle|Muscles, Spine|Backbone, Rib|Ribs, Skull, Forehead, Chin, Cheek|Cheeks, Eyebrow|Eyebrows, Eyelash|Eyelashes, Throat, Palm, Nail|Nails, Fingernail, Thigh, Calf, Armpit, Jaw, Beard, Eyelid, Knuckle, Intestine|Intestines, Stomach, Vein|Veins, Artery, Appendix, Bladder, Nostril, Temple, Sole, Navel|Belly button, Pelvis, Collarbone"),
];

// Open prompts, no answer list: every answer starts accepted and the leader rejects the bad ones.
const PROMPTS: readonly string[] = [
  "Name something you find in a school bag",
  // Food and drink
  "Name a food you can eat for breakfast",
  "Name a dessert",
  "Name a flavor of ice cream",
  "Name a type of bread",
  "Name a Middle Eastern dish",
  "Name a Jordanian dish",
  "Name a type of cheese",
  "Name something you put on a burger",
  "Name a food that is red",
  "Name a food that is spicy",
  "Name a snack you buy from a gas station",
  "Name a sandwich filling",
  "Name a kind of soup",
  "Name something you can dip in hummus",
  "Name a sweet from the Arab world",
  "Name a candy or chocolate brand",
  "Name a cereal",
  // School and university
  "Name something you find in a classroom",
  "Name a university major",
  "Name something you use to take notes",
  "Name something students complain about",
  "Name an excuse for not doing homework",
  "Name something you find in a library",
  "Name something you bring to an exam",
  "Name a famous scientist",
  "Name something you do during a lecture besides listening",
  "Name a website you visit every day",
  "Name something that is always on a student's desk",
  // Home
  "Name something in a kitchen",
  "Name something in a bathroom",
  "Name a piece of furniture",
  "Name something you plug in",
  "Name a household chore",
  "Name something you find in a fridge",
  "Name something you find in a garage",
  "Name something you find under a bed",
  "Name something in a living room",
  "Name something you turn on and off",
  "Name something that is always lost around the house",
  "Name something that makes noise at night",
  "Name something you can find in a toolbox",
  "Name a cleaning product",
  // Animals and nature
  "Name an animal that lives in the desert",
  "Name an animal that lives in the ocean",
  "Name a pet",
  "Name an animal with four legs",
  "Name a bird",
  "Name an insect",
  "Name an animal you see at a zoo",
  "Name an animal that is black and white",
  "Name a dog breed",
  "Name an animal that can fly",
  "Name a flower",
  "Name a tree",
  "Name something you find at the beach",
  "Name something you find in a forest",
  "Name an animal that is faster than you",
  "Name a dangerous animal",
  // Geography and travel
  "Name a famous landmark",
  "Name a city in the Middle East",
  "Name a famous river",
  "Name an island",
  "Name a country with a red and white flag",
  "Name something you pack for a trip",
  "Name an airline",
  "Name a place you would love to visit",
  "Name a famous mountain",
  "Name something you see at an airport",
  "Name a famous ancient site",
  // Entertainment
  "Name a superhero",
  "Name a cartoon character",
  "Name a movie everyone has seen",
  "Name a TV show",
  "Name a video game",
  "Name a board game",
  "Name a card game",
  "Name a singer",
  "Name a song you know every word of",
  "Name a villain",
  "Name an anime",
  "Name a character in a children's story",
  "Name something you do at a birthday party",
  "Name a famous actor",
  "Name a mobile game",
  "Name a YouTuber or streamer",
  "Name a movie with a sequel",
  "Name something you would see at a concert",
  // Sports and games
  "Name a sport played in the Olympics",
  "Name a sport played without a ball",
  "Name a football club",
  "Name a famous footballer",
  "Name a sport played in water",
  "Name a piece of gym equipment",
  "Name something you need to play football",
  "Name a team sport",
  "Name a position in football",
  // Technology
  "Name a tech company",
  "Name something with a screen",
  "Name something that uses Wi-Fi",
  "Name a thing you do on your phone",
  "Name a search engine or browser",
  "Name something that runs on batteries",
  "Name an app on almost everyone's phone",
  // Everyday life
  "Name something you wear on your feet",
  "Name something you wear on your head",
  "Name an item of clothing",
  "Name a brand of shoes",
  "Name a job",
  "Name a profession that needs a uniform",
  "Name something you do before bed",
  "Name something you do in the morning",
  "Name something you do when you are bored",
  "Name something you carry in your pocket",
  "Name a thing people argue about",
  "Name something you do at a wedding",
  "Name something you see on a road",
  "Name something you do on a weekend",
  "Name something you do at a restaurant",
  "Name something you buy at a supermarket",
  "Name a type of shop",
  "Name something you do while waiting in line",
  "Name a hobby",
  "Name something you do on a rainy day",
  "Name something people do during Ramadan",
  "Name something you do on Eid",
  "Name a type of building",
  // Shapes, colors, numbers, words
  "Name a four letter word",
  "Name something that is round",
  "Name something that is yellow",
  "Name something that is green",
  "Name something that is cold",
  "Name something that is hot",
  "Name something that is sticky",
  "Name something that is very loud",
  "Name something that is very small",
  "Name something that is very heavy",
  "Name something that is soft",
  "Name something that is sharp",
  "Name something that is shiny",
  "Name something that is sweet",
  "Name something that is expensive",
  "Name something that is free",
  "Name something that smells bad",
  "Name something that smells good",
  // Would you rather style
  "Name something you would take to a desert island",
  "Name something you would buy with a million dollars",
  "Name a superpower you would want",
  "Name something you are afraid of",
  "Name an animal you would want as a pet",
  "Name something you would put in a time capsule",
  "Name something you can't live without",
  "Name a gift you would give a friend",
  "Name something you would find in a treasure chest",
  "Name something you would bring to a picnic",
  "Name a reason to be late",
  "Name something you would do if you were invisible",
];

export const QUESTIONS: readonly OpenQuestion[] = [
  ...LISTED,
  ...CLOSED,
  ...PROMPTS.filter((prompt) => ![...LISTED, ...CLOSED].some((q) => q.prompt === prompt)).map((prompt) => ({ prompt })),
];
