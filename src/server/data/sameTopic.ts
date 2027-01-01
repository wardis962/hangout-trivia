// Questions about the same thing in different games. Whoever has seen one of them has seen them all.

/** Every group by its history keys. Lists with exactly the same question are linked without being here. */
export const SAME_TOPIC: readonly (readonly string[])[] = [
  ["bluff:The national animal of Scotland is the ____.", "What is Scotland's national animal?"],
  ["bluff:In 1932, Australia sent soldiers with machine guns to fight ____.", "Which animal did Australia lose a 'war' against?"],
  ["bluff:The ancient Romans washed their clothes with ____.", "What did Romans use as mouthwash?"],
  ["bluff:In Jordan's Black Desert, scientists found some 14,000-year-old ____.", "much:The oldest bread ever found was baked in the desert of Jordan. How old is it?"],
  ["bluff:Before games, Nintendo sold ____.", "What did Nintendo make when it began in 1889?"],
  ["bluff:The first video on YouTube was filmed at a ____.", "What was the first video ever on YouTube about?", "much:How long is the very first video on YouTube?"],
  ["bluff:In his first game, Super Mario was called ____.", "What was Mario called in the first Donkey Kong?"],
  ["bluff:The Canary Islands got their name from ____.", "The Canary Islands are most likely named after which animal?"],
  ["bluff:The dot on top of the letter i is called a ____.", "What is the dot over an i called?"],
  ["bluff:An Olympic gold medal is mostly made of ____.", "Olympic gold medals are mostly made of what?"],
  ["bluff:In 1945, a chicken named Mike became famous for living 18 months without a ____.", "much:Mike the chicken lost his head in 1945. How long did he live after that?"],
  ["bluff:The Eiffel Tower was not torn down because it was useful as a ____.", "Which tower was meant to be torn down after 20 years?"],
  ["bluff:Saudi Arabia is the biggest country without a ____.", "Which country has no rivers at all?", "much:How many rivers that never dry up does Saudi Arabia have?"],
  ["bluff:Bubble wrap was first meant to be ____.", "What was bubble wrap invented to be?"],
  ["bluff:In 1971, an astronaut played ____ on the Moon.", "Which sport has been played on the Moon?"],
  ["Which country has the most time zones?", "much:How many time zones does France have, with all its lands around the world?"],
  ["Which country has the most islands?", "much:How many islands does Sweden have?"],
  ["Which planet has the most known moons?", "much:How many moons did Saturn have in 2025?"],
  ["potato:Name a body part", "open:Name a part of the body"],
  ["potato:Name a city or town in Jordan", "open:Name a city in Jordan", "rare:Name a city, town or village in Jordan"],
  ["potato:Name a country in Africa", "rare:Name a country in Africa or Asia", "potato:Name a country in Asia"],
  ["potato:Name a country in North or South America", "open:Name a country in South America"],
  ["potato:Name a herb or spice", "open:Name a spice"],
  ["potato:Name a capital city", "rare:Name the capital of a country"],
  ["open:Name a soft drink brand", "rare:Name a brand of soft drink, juice or energy drink"],
  ["open:Name a fast food restaurant", "rare:Name a fast food, burger, pizza, chicken, coffee, cafe or restaurant chain"],
  ["open:Name a flavor of ice cream", "rare:Name an ice cream flavor"],
  ["open:Name a candy or chocolate brand", "rare:Name a chocolate bar or chocolate brand"],
  ["open:Name something in a kitchen", "rare:Name something you find in a kitchen (no food or drinks)"],
  ["open:Name a video game", "rare:Name a video game or video game series"],
  ["open:Name a famous footballer", "rare:Name a famous footballer, past or present"],
  ["open:Name a superhero", "rare:Name a superhero or comic book villain"],
  ["open:Name a TV show", "rare:Name a TV series, cartoon or anime (no reality or talk shows)"],
  ["open:Name a Jordanian dish", "rare:Name a savory Arabic dish people eat in Jordan (no sweets)"],
  ["open:Name a sweet from the Arab world", "rare:Name an Arab or Turkish dessert"],
  ["open:Name a social media app", "open:Name a messaging app", "open:Name an app on almost everyone's phone"],
  ["open:Name a pet", "open:Name an animal you would want as a pet"],
  ["open:Name a dessert", "open:Name a sweet from the Arab world"],
  ["open:Name a Middle Eastern dish", "open:Name a Jordanian dish"],
  ["open:Name something you do when you are stuck in traffic", "open:Name something you do on a long bus ride"],
  ["bluff:At first, the Hollywood sign had another word at the end: ____.", "much:How tall are the letters of the Hollywood sign?"],
  ["bluff:The man who invented Coca-Cola was a ____.", "much:In which year did people drink the first Coca-Cola?"],
  ["bluff:For Snow White, Walt Disney got one normal Oscar and seven ____ ones.", "Which was Disney's first full-length animated film?"],
  ["In which sport did Jordan win its first Olympic gold?", "much:In which year did Jordan win its first Olympic medal?"],
  ["Who made the first mobile phone you could buy?", "much:What did the first mobile phone you could buy cost in the US in 1984?"],
  ["Who was on the very first Apple logo?", "much:In 1976, the third founder of Apple gave up his 10% of the company. For how much?"],
  ["much:About how many bones does a baby have when it is born?", "Who has more bones?"],
  ["much:How hot is it on Venus?", "Which planet is the hottest?"],
  ["much:How many years does light need to get here from the nearest star after the Sun?", "Which star is the closest to Earth?"],
  ["much:How long is the movie Titanic?", "Which was the first film to win 11 Oscars?"],
  ["much:About how fast does the International Space Station fly?", "much:How many sunrises do astronauts on the space station see in 24 hours?"],
  ["open:Name an ocean or a sea", "potato:Name a sea, gulf or ocean"],
  ["open:Name a famous river", "potato:Name a river"],
  ["open:Name a piece of furniture", "potato:Name a piece of furniture"],
  ["open:Name something in a bathroom", "potato:Name something you find in a bathroom"],
  ["open:Name a school subject", "potato:Name a school or university subject"],
  ["open:Name an insect", "potato:Name an insect or creepy-crawly"],
  ["open:Name a mode of transport", "potato:Name a way to get around: any vehicle or ride"],
  ["open:Name a type of bread", "potato:Name a kind of bread or baked dough"],
  ["open:Name a hot drink", "potato:Name a hot or cold drink"],
  ["open:Name a planet in our solar system", "potato:Name something in space: a planet, a star, anything up there"],
  ["open:Name a tech company", "open:Name a phone brand", "potato:Name a technology company"],
  ["potato:Name a country that has hosted the Olympics or the football World Cup", "open:Name a country that has won the World Cup"],
  ["open:Name something you always forget when you leave the house", "open:Name something you carry in your pocket"],
  ["open:Name a type of cheese", "rare:Name a kind of cheese"],
  ["open:Name a board game", "open:Name a card game", "rare:Name a board game or card game"],
  ["open:Name something you can find in a toolbox", "rare:Name a tool for building, fixing things or gardening"],
  ["open:Name a brand of shoes", "rare:Name a brand of clothes, shoes or bags"],
  ["open:Name a website you visit every day", "open:Name an app on almost everyone's phone", "rare:Name an app or a website"],
  ["open:Name a famous landmark", "rare:Name a famous building, monument or sight anywhere in the world"],
  ["open:Name a type of building", "rare:Name a kind of building"],
  ["open:Name an anime", "rare:Name an anime or manga"],
  ["open:Name a singer", "rare:Name an Arab singer, past or present"],
  ["open:Name a famous scientist", "rare:Name a scientist or inventor"],
  ["open:Name a cartoon character", "rare:Name a character from a Disney or Pixar movie or cartoon"],
  ["open:Name a famous actor", "rare:Name a movie or TV actor, Arab or foreign (actresses too)"],
];

// "Name a dessert" in two games is one question, so lists are known by their text alone.
const plain = (key: string): string => key.replace(/^(?:potato|open|rare):/, "list:");

// Groups that share a question become one group, in whatever order they are written.
const parents = new Map<string, string>();
const rootOf = (key: string): string => {
  let at = key;
  for (let up = parents.get(at); up !== undefined; up = parents.get(at)) at = up;
  return at;
};
for (const group of SAME_TOPIC) {
  const first = rootOf(plain(group[0]));
  for (const key of group) {
    const root = rootOf(plain(key));
    if (root !== first) parents.set(root, first);
  }
}

/** One name for everything that counts as the same question. */
export const topicOf = (key: string): string => rootOf(plain(key));
