// Server-only: never import this from client code, or players could read the answers.
// Each answer is "Canonical|alias|alias".

export interface OpenQuestion {
  prompt: string;
  answers: readonly string[];
}

const list = (text: string): string[] => text.split(",").map((s) => s.trim());

export const QUESTIONS: readonly OpenQuestion[] = [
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
  {
    prompt: "Name something you find in a school bag",
    answers: list(
      "Book|books|textbook, Notebook, Pen|pens, Pencil|pencils, Eraser|rubber, Sharpener, Ruler, Calculator, Laptop, Tablet, Phone|mobile, Charger, Water bottle|bottle, Lunch box|lunch|sandwich, Pencil case, Scissors, Glue, Highlighter, Marker, Keys, Wallet, Money, Headphones|earphones, Glasses, Tissues, Paper, Folder, Stapler",
    ),
  },
];
