// Server-only: never import this from client code, or players could read the answers.
// Nobody can overrule this mode's checks, so only use categories whose list is (nearly) complete.
// Each answer is "Canonical|alias|alias". Entries are separated by commas.

export interface ListPrompt {
  prompt: string;
  answers: readonly string[];
}

const list = (text: string): string[] => text.split(",").map((s) => s.trim());

/** Joins lists, keeping one entry per canonical name (Turkey is in both Europe and Asia). */
const union = (...lists: readonly string[][]): string[] => [
  ...new Map(lists.flat().map((entry) => [entry.split("|")[0], entry])).values(),
];

const AFRICA = list(
  "Algeria, Angola, Benin, Botswana, Burkina Faso|Burkina, Burundi, Cameroon, Cape Verde|Cabo Verde, Central African Republic|CAR, Chad, Comoros, Democratic Republic of the Congo|Democratic Republic of Congo|DR Congo|DRC, Republic of the Congo|Congo|Congo Brazzaville, Djibouti, Egypt, Equatorial Guinea, Eritrea, Eswatini|Swaziland, Ethiopia, Gabon, Gambia, Ghana, Guinea, Guinea-Bissau, Ivory Coast|Cote d'Ivoire, Kenya, Lesotho, Liberia, Libya, Madagascar, Malawi, Mali, Mauritania, Mauritius, Morocco, Mozambique, Namibia, Niger, Nigeria, Rwanda, Sao Tome and Principe|Sao Tome, Senegal, Seychelles, Sierra Leone, Somalia, South Africa, South Sudan, Sudan, Tanzania, Togo, Tunisia, Uganda, Zambia, Zimbabwe",
);

const EUROPE = list(
  "Albania, Andorra, Armenia, Austria, Azerbaijan, Belarus, Belgium, Bosnia and Herzegovina|Bosnia, Bulgaria, Croatia, Cyprus, Czech Republic|Czechia, Denmark, Estonia, Finland, France, Georgia, Germany, Greece, Hungary, Iceland, Ireland, Italy, Kazakhstan, Kosovo, Latvia, Liechtenstein, Lithuania, Luxembourg, Malta, Moldova, Monaco, Montenegro, Netherlands|Holland, North Macedonia|Macedonia, Norway, Poland, Portugal, Romania, Russia, San Marino, Serbia, Slovakia, Slovenia, Spain, Sweden, Switzerland, Turkey|Turkiye, Ukraine, United Kingdom|UK|U.K.|Britain|Great Britain|England, Vatican City|Vatican",
);

const ASIA = list(
  "Afghanistan, Armenia, Azerbaijan, Bahrain, Bangladesh, Bhutan, Brunei, Cambodia, China, Cyprus, Egypt, Georgia, India, Indonesia, Iran, Iraq, Israel, Japan, Jordan, Kazakhstan, Kuwait, Kyrgyzstan, Laos, Lebanon, Malaysia, Maldives, Mongolia, Myanmar|Burma, Nepal, North Korea, Oman, Pakistan, Palestine, Philippines, Qatar, Russia, Saudi Arabia|Saudi|KSA, Singapore, South Korea|Korea, Sri Lanka, Syria, Taiwan, Tajikistan, Thailand, Timor-Leste|East Timor, Turkey|Turkiye, Turkmenistan, United Arab Emirates|UAE|U.A.E.|Emirates, Uzbekistan, Vietnam, Yemen",
);

const AMERICAS = list(
  "Antigua and Barbuda|Antigua, Argentina, Bahamas, Barbados, Belize, Bolivia, Brazil, Canada, Chile, Colombia, Costa Rica, Cuba, Dominica, Dominican Republic, Ecuador, El Salvador|Salvador, Grenada, Guatemala, Guyana, Haiti, Honduras, Jamaica, Mexico, Nicaragua, Panama, Paraguay, Peru, Saint Kitts and Nevis|St Kitts and Nevis|Saint Kitts|St Kitts, Saint Lucia|St Lucia, Saint Vincent and the Grenadines|St Vincent and the Grenadines|Saint Vincent|St Vincent, Suriname, Trinidad and Tobago|Trinidad, United States|USA|US|U.S.A.|U.S.|America|United States of America, Uruguay, Venezuela",
);

const OCEANIA = list(
  "Australia, Fiji, Kiribati, Marshall Islands, Micronesia, Nauru, New Zealand, Palau, Papua New Guinea, Samoa, Solomon Islands, Tonga, Tuvalu, Vanuatu",
);

const COUNTRIES = union(AFRICA, EUROPE, ASIA, AMERICAS, OCEANIA);

export const PROMPTS: readonly ListPrompt[] = [
  { prompt: "Name a country", answers: COUNTRIES },
  { prompt: "Name a country in Africa", answers: AFRICA },
  { prompt: "Name a country in Europe", answers: EUROPE },
  { prompt: "Name a country in Asia", answers: ASIA },
  { prompt: "Name a country in North or South America", answers: AMERICAS },
  {
    prompt: "Name a country that ends with the letter A",
    answers: COUNTRIES.filter((entry) => entry.split("|")[0].endsWith("a")),
  },
  {
    prompt: "Name an Arab country",
    answers: list(
      "Algeria, Bahrain, Comoros, Djibouti, Egypt, Iraq, Jordan, Kuwait, Lebanon, Libya, Mauritania, Morocco, Oman, Palestine, Qatar, Saudi Arabia|Saudi|KSA, Somalia, Sudan, Syria, Tunisia, United Arab Emirates|UAE|U.A.E.|Emirates, Yemen",
    ),
  },
  {
    prompt: "Name a capital city",
    answers: list(
      "Abu Dhabi, Abuja, Accra, Addis Ababa, Algiers, Amman, Amsterdam, Andorra la Vella, Ankara, Antananarivo, Apia, Ashgabat, Asmara, Astana|Nur-Sultan, Asuncion, Athens, Baghdad, Baku, Bamako, Bandar Seri Begawan, Bangkok, Bangui, Banjul, Basseterre, Beijing, Beirut, Belgrade, Belmopan, Berlin, Bern, Bishkek, Bissau, Bogota, Brasilia, Bratislava, Brazzaville, Bridgetown, Brussels, Bucharest, Budapest, Buenos Aires, Bujumbura, Cairo, Canberra, Cape Town, Caracas, Castries, Chisinau, Colombo, Conakry, Copenhagen, Dakar, Damascus, Dhaka, Dili, Djibouti, Dodoma, Doha, Dublin, Dushanbe, Freetown, Funafuti, Gaborone, Georgetown, Gitega, Guatemala City, Hanoi, Harare, Havana, Helsinki, Honiara, Islamabad, Jakarta, Jerusalem, Juba, Kabul, Kampala, Kathmandu, Khartoum, Kyiv|Kiev, Kigali, Kingston, Kingstown, Kinshasa, Kuala Lumpur, Kuwait City|Kuwait, La Paz, Libreville, Lilongwe, Lima, Lisbon, Ljubljana, Lome, London, Luanda, Lusaka, Luxembourg, Madrid, Majuro, Malabo, Male, Managua, Manama, Manila, Maputo, Maseru, Mbabane, Mexico City, Minsk, Mogadishu, Monaco, Monrovia, Montevideo, Moroni, Moscow, Muscat, N'Djamena|Ndjamena, Nairobi, Nassau, Naypyidaw, New Delhi|Delhi, Ngerulmud, Niamey, Nicosia, Nouakchott, Nuku'alofa|Nukualofa, Oslo, Ottawa, Ouagadougou, Palikir, Panama City, Paramaribo, Paris, Phnom Penh, Podgorica, Port Louis, Port Moresby, Port Vila, Port-au-Prince, Port of Spain, Porto-Novo, Prague, Praia, Pretoria, Pristina, Pyongyang, Quito, Rabat, Reykjavik, Riga, Riyadh, Rome, Roseau, San Jose, San Marino, San Salvador, Sanaa|Sana'a, Santiago, Santo Domingo, Sao Tome, Sarajevo, Seoul, Singapore, Skopje, Sofia, Stockholm, Sucre, Suva, Taipei, Tallinn, Tarawa|South Tarawa, Tashkent, Tbilisi, Tegucigalpa, Tehran, Thimphu, Tirana, Tokyo, Tripoli, Tunis, Ulaanbaatar|Ulan Bator, Vaduz, Valletta, Vatican City|Vatican, Victoria, Vienna, Vientiane, Vilnius, Warsaw, Washington|Washington DC|Washington D.C., Wellington, Windhoek, Yamoussoukro, Yaounde, Yerevan, Zagreb",
    ),
  },
  {
    prompt: "Name a chemical element",
    answers: list(
      "Hydrogen, Helium, Lithium, Beryllium, Boron, Carbon, Nitrogen, Oxygen, Fluorine, Neon, Sodium, Magnesium, Aluminium|Aluminum, Silicon, Phosphorus, Sulfur|Sulphur, Chlorine, Argon, Potassium, Calcium, Scandium, Titanium, Vanadium, Chromium|Chrome, Manganese, Iron, Cobalt, Nickel, Copper, Zinc, Gallium, Germanium, Arsenic, Selenium, Bromine, Krypton, Rubidium, Strontium, Yttrium, Zirconium, Niobium, Molybdenum, Technetium, Ruthenium, Rhodium, Palladium, Silver, Cadmium, Indium, Tin, Antimony, Tellurium, Iodine, Xenon, Cesium|Caesium, Barium, Lanthanum, Cerium, Praseodymium, Neodymium, Promethium, Samarium, Europium, Gadolinium, Terbium, Dysprosium, Holmium, Erbium, Thulium, Ytterbium, Lutetium, Hafnium, Tantalum, Tungsten, Rhenium, Osmium, Iridium, Platinum, Gold, Mercury, Thallium, Lead, Bismuth, Polonium, Astatine, Radon, Francium, Radium, Actinium, Thorium, Protactinium, Uranium, Neptunium, Plutonium, Americium, Curium, Berkelium, Californium, Einsteinium, Fermium, Mendelevium, Nobelium, Lawrencium, Rutherfordium, Dubnium, Seaborgium, Bohrium, Hassium, Meitnerium, Darmstadtium, Roentgenium, Copernicium, Nihonium, Flerovium, Moscovium, Livermorium, Tennessine, Oganesson",
    ),
  },
  {
    prompt: "Name a US state",
    answers: list(
      "Alabama, Alaska, Arizona, Arkansas, California, Colorado, Connecticut, Delaware, Florida, Georgia, Hawaii, Idaho, Illinois, Indiana, Iowa, Kansas, Kentucky, Louisiana, Maine, Maryland, Massachusetts, Michigan, Minnesota, Mississippi, Missouri, Montana, Nebraska, Nevada, New Hampshire, New Jersey, New Mexico, New York, North Carolina, North Dakota, Ohio, Oklahoma, Oregon, Pennsylvania, Rhode Island, South Carolina, South Dakota, Tennessee, Texas, Utah, Vermont, Virginia, Washington, West Virginia, Wisconsin, Wyoming",
    ),
  },
  {
    prompt: "Name a fruit",
    answers: list(
      "Apple, Banana, Orange, Mango|Mangoes, Strawberry|Strawberries, Watermelon, Melon|Cantaloupe|Honeydew, Grape, Pineapple|Ananas, Peach|Peaches, Pear|Pears, Cherry|Cherries, Kiwi|Kiwis|Kiwifruit, Lemon, Lime|Limes, Apricot, Plum|Plums|Prune, Fig|Figs, Date|Dates, Pomegranate, Guava, Papaya|Pawpaw, Coconut, Avocado|Avocados|Avocadoes, Tomato|Tomatoes, Blueberry|Blueberries, Raspberry|Raspberries, Blackberry|Blackberries, Grapefruit, Tangerine, Mandarin, Clementine, Satsuma, Lychee|Litchi, Longan, Rambutan, Passion fruit|Passionfruit|Maracuja, Dragon fruit|Dragonfruit|Pitaya, Persimmon|Kaki, Quince, Mulberry|Mulberries, Cranberry|Cranberries, Gooseberry|Gooseberries, Elderberry|Elderberries, Boysenberry|Boysenberries, Currant|Blackcurrant|Redcurrant, Acai, Goji|Goji berry, Jackfruit, Durian, Nectarine, Olive, Starfruit|Star fruit|Carambola, Pomelo, Kumquat, Loquat|Askadinya|Eskidunya, Tamarind, Mangosteen, Custard apple|Cherimoya|Ishta, Soursop|Graviola, Breadfruit, Prickly pear|Cactus fruit|Cactus pear|Sabr, Plantain, Yuzu, Bergamot, Jujube, Cucumber, Pumpkin, Sapodilla, Feijoa, Physalis|Cape gooseberry, Green plum|Janerik|Janarek, Raisin",
    ),
  },
  {
    prompt: "Name a car brand",
    answers: list(
      "Toyota, Honda, Nissan, Mazda, Mitsubishi, Subaru, Suzuki, Lexus, Infiniti|Infinity, Acura, Daihatsu, Isuzu, Datsun, Hyundai, Kia, Genesis, SsangYong|KGM, Daewoo, BMW, Mercedes|Mercedes Benz|Benz|Maybach, Audi, Volkswagen|VW, Porsche, Opel|Vauxhall, Smart, Ford, Chevrolet|Chevy, GMC, Cadillac, Dodge, Ram, Chrysler, Jeep, Tesla, Lincoln, Buick, Pontiac, Oldsmobile, Saturn, Hummer, Mercury, Plymouth, Ferrari, Lamborghini|Lambo, Maserati, Fiat, Alfa Romeo|Alfa, Lancia, Abarth, Pagani, Iveco, Bugatti, Peugeot, Renault, Citroen, DS, Alpine, Dacia, Volvo, Saab, Polestar, Koenigsegg, Skoda, Seat, Cupra, Land Rover|Range Rover, Jaguar, Mini|Mini Cooper, Bentley, Rolls Royce, Aston Martin, McLaren, Lotus, MG, Rover, Morgan, TVR, Triumph, Rimac, Lada, BYD, Geely, Chery, Changan, Haval, Great Wall, GAC, Jetour, Exeed, Omoda, Jaecoo, Hongqi, Dongfeng, FAW, JAC, BAIC, Nio, Xpeng, Li Auto, Zeekr, Lynk & Co|Lynk and Co, Xiaomi, Bestune, Foton, Deepal, Avatr, Leapmotor, Tank, Lucid, Rivian, Fisker, Tata, Mahindra, Maruti, Proton, Perodua, VinFast, Togg",
    ),
  },
];
