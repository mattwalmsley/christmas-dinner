// Every dish, its ingredients and its steps. This is the file to edit to change defaults.
//
// Ingredients: 'Name|amount per person|unit|aisle'. Amount 0 = "check you have it".
//              Amount W = the joint's weight.
// Methods: steps and method describe the default way to cook a dish. methods lists the others,
//          each with its own steps, any extra ingredients, and needs: 'slow' or 'air' if that kit is required.
// Steps:
//   k     prep (needs a cook) | oven | hob | slow (slow cooker) | micro (microwave) | air (air fryer only: temp, fit) | rest (nobody and nothing needed)
//   m     default minutes, 'weight' for the joint's usual sum, or a function of its weight in kg
//   setting   slow cooker High or Low. overnight: goes in before bed instead of in the small hours
//   nb    can be done the night before; the text says how to store it
//   t     fan oven temperature: [lowest, highest, ideal] in Celsius
//   u     oven space out of 9 (3 shelves x 3 small trays) when feeding 8
//   af    air fryer version: m minutes, t Celsius, fit = people fed per compartment
//   hold  minutes it can wait afterwards before it suffers
//   late  must be done just before the next step rather than well ahead
//   (a dish can also have ends: minutes before the main course, or 'after' the main course)
//   core  temperature the middle of the meat must reach, or 'beef' to follow the chosen doneness.
//         A dish's probe says where to measure.
//   onlyNb  only needed if the earlier steps were done the night before
//   foil  minutes at the end of roasting with the foil off; the rest is covered
//   help  a non-cooking job, given to a helper when there is one
//   stretch a rest that starts as soon as the previous step ends

export const AISLES = {
  veg: 'Fruit and veg', meat: 'Meat and fish', chill: 'Dairy and chilled',
  cup: 'Cupboard', drink: 'Wine and spirits', table: 'Table', own: 'Your extras',
  check: 'Check you have',
};

export const CATEGORIES = [
  ['main', 'Meats and mains'], ['trim', 'Trimmings'], ['veg', 'Potatoes and veg'],
  ['sauce', 'Gravy and sauces'], ['starter', 'Starters'], ['pud', 'Puddings and after'],
  ['table', 'Table and helping out'],
];

// Slow cooker steps, on High for the same day or on Low overnight.
const slow = (n, high, low, d) => ({
  high: { k: 'slow', n, m: high, setting: 'High', hold: 60, d },
  low: { k: 'slow', n, m: low, setting: 'Low', hold: 420, overnight: true, d: `${d} Once done, let it switch to warm.` },
});
const hamSlow = slow('Slow cook the ham', 240, 480, 'Just cover with cider, cola or water. Start from fully defrosted, and keep the lid on.');
const crownSlow = slow('Slow cook the turkey crown', 270, 480, 'Sit it on the onion with a splash of stock. For crowns up to about 2.5 kg, fully defrosted. It must reach 75°C.');
const beefSlow = slow('Slow cook the beef', 300, 480, 'Add the veg and stock. Brisket or silverside suits this better than a lean roasting joint.');
const glazeHam = ahead => [
  { k: 'prep', n: 'Score, stud and glaze the ham', m: 15, nb: ahead ? 'Carry straight on to the oven.' : undefined, late: true, d: 'Lift off the skin, leaving the fat on.' },
  { k: 'oven', n: 'Bake the glazed ham', core: 75, m: 30, t: [165, 210, 190], u: 2, nb: ahead ? 'Cool, then wrap and refrigerate. Serve cold.' : undefined, hold: 60, d: 'Check it has reached 75°C in the middle.' },
  { k: 'prep', n: 'Slice the ham', m: 10, late: true, hold: 20 },
];

const poultry = kg => 20 * kg + (kg < 4 ? 70 : 90);

// Beef can be served pink. out is when to take it from the oven, eat is what it climbs to while resting.
export const BEEF = {
  rare: { name: 'Rare', out: 50, eat: 55, time: 0.75 }, mediumrare: { name: 'Medium rare', out: 55, eat: 60, time: 0.87 },
  medium: { name: 'Medium', out: 60, eat: 65, time: 1 }, well: { name: 'Well done', out: 70, eat: 75, time: 1.2 },
};

export const DISHES = [
  { id: 'turkey', name: 'Whole turkey', cat: 'main', on: true, method: 'Roast, foil on then off', probe: 'Thickest part of the breast, and the inside of the thigh. Keep clear of the bone.',
    weight: { pp: 0.5, min: 3, max: 10, mins: poultry }, poultry: true,
    ing: ['Whole turkey|W|kg|meat', 'Smoked streaky bacon|1|rashers|meat', 'Butter|12|g|chill', 'Red wine|15|ml|drink', 'Garlic salt|0||check', 'Kitchen foil|0||check'],
    steps: [
      { k: 'prep', n: 'Butter the turkey and lay bacon on top', m: 15, nb: 'Cover and keep on the bottom shelf of the fridge.', d: 'Take out the giblets for the gravy. Rub butter under and over the skin, season with garlic salt, cover the breast with streaky bacon and add a splash of red wine to the tin.' },
      { k: 'rest', n: 'Turkey out of the fridge', m: 60, d: 'Takes the chill off so it cooks evenly.', hold: 15 },
      { k: 'oven', n: 'Roast the turkey', core: 75, m: 'weight', t: [155, 170, 160], u: 6, hold: 60, foil: 40, d: 'It is done when the thickest part of the thigh and breast reaches 75°C and the juices run clear. If your label gives a different time, use that.' },
      { k: 'rest', n: 'Turkey out, rest under foil', m: 30, stretch: true, d: 'Pour the juices into the gravy.' },
      { k: 'prep', n: 'Carve the turkey', m: 15, late: true, hold: 5 },
    ],
    methods: [{ id: 'flat', name: 'Spatchcock, roast flat', steps: [
      { k: 'prep', n: 'Flatten the turkey, butter it and lay bacon on top', m: 25, nb: 'Cover and keep on the bottom shelf of the fridge.', d: 'Take out the giblets, cut out the backbone with strong scissors, turn over and press flat. A butcher will do this for you.' },
      { k: 'rest', n: 'Turkey out of the fridge', m: 45, hold: 15 },
      { k: 'oven', n: 'Roast the flattened turkey', core: 75, m: kg => 12 * kg + 40, t: [170, 190, 180], u: 6, hold: 45, d: 'Cooks much faster than a whole bird, so start checking early. Done when the thickest parts reach 75°C.' },
      { k: 'rest', n: 'Turkey out, rest under foil', m: 30, stretch: true, d: 'Pour the juices into the gravy.' },
      { k: 'prep', n: 'Carve the turkey', m: 15, late: true, hold: 5 },
    ] }] },
  { id: 'crown', name: 'Turkey crown', cat: 'main', method: 'Roast, foil on then off', weight: { pp: 0.3, min: 1.5, max: 5, mins: poultry }, poultry: true, probe: 'Thickest part of the breast, clear of the bone.',
    ing: ['Turkey crown|W|kg|meat', 'Smoked streaky bacon|1|rashers|meat', 'Butter|10|g|chill', 'Garlic salt|0||check', 'Kitchen foil|0||check'],
    steps: [
      { k: 'prep', n: 'Butter the crown and lay bacon on top', m: 10, nb: 'Cover and keep on the bottom shelf of the fridge.' },
      { k: 'rest', n: 'Crown out of the fridge', m: 45, hold: 15 },
      { k: 'oven', n: 'Roast the turkey crown', core: 75, m: 'weight', t: [155, 170, 160], u: 4, hold: 45, foil: 30, d: 'Done when the thickest part reaches 75°C. If your label gives a different time, use that.' },
      { k: 'rest', n: 'Crown out, rest under foil', m: 30, stretch: true },
      { k: 'prep', n: 'Carve the crown', m: 10, late: true, hold: 5 },
    ],
    methods: ['high', 'low'].map(x => ({ id: x, name: `Slow cooker on ${x}, then crisp`, needs: 'slow', ing: ['Onions|0.25||veg', 'Chicken stock cubes|0||check'], steps: [
      { k: 'prep', n: 'Season the crown and slice the onion', m: 10, late: true },
      crownSlow[x],
      { k: 'oven', n: 'Crisp the skin of the crown', core: 75, m: 15, t: [190, 220, 200], u: 4, hold: 30, d: 'Check it has reached 75°C in the middle.' },
      { k: 'rest', n: 'Crown out, rest under foil', m: 20, stretch: true },
      { k: 'prep', n: 'Carve the crown', m: 10, late: true, hold: 5 },
    ] })).concat({ id: 'air', name: 'Air fryer', needs: 'air', steps: [
      { k: 'prep', n: 'Butter and season the crown', m: 10, nb: 'Cover and keep on the bottom shelf of the fridge.' },
      { k: 'rest', n: 'Crown out of the fridge', m: 30, hold: 15 },
      { k: 'air', n: 'Air fry the turkey crown', core: 75, m: kg => 30 * kg + 20, temp: 165, fit: 99, hold: 30, d: 'Check that it fits with space around it. Turn once. Done when the thickest part reaches 75°C.' },
      { k: 'rest', n: 'Crown out, rest under foil', m: 20, stretch: true },
      { k: 'prep', n: 'Carve the crown', m: 10, late: true, hold: 5 },
    ] }) },
  { id: 'beef', name: 'Beef', cat: 'main', method: 'Roast', weight: { pp: 0.25, min: 1, max: 5, mins: kg => 45 * kg + 20 }, probe: 'Centre of the thickest part.',
    ing: ['Beef roasting joint|W|kg|meat', 'English mustard|0||check', 'Olive oil|0||check'],
    steps: [
      { k: 'rest', n: 'Beef out of the fridge', m: 45, hold: 15 },
      { k: 'prep', n: 'Season the beef and rub with mustard', m: 5, late: true },
      { k: 'oven', n: 'Roast the beef', core: 'beef', m: 'weight', t: [155, 180, 170], u: 3, hold: 30, d: 'It carries on cooking as it rests.' },
      { k: 'rest', n: 'Beef out, rest under foil', m: 20, stretch: true },
      { k: 'prep', n: 'Carve the beef', m: 10, late: true, hold: 5 },
    ],
    methods: ['high', 'low'].map(x => ({ id: x, name: `Slow cooker on ${x}`, needs: 'slow', ing: ['Carrots|50|g|veg', 'Onions|0.25||veg', 'Beef stock cubes|0||check'], steps: [
      { k: 'prep', n: 'Season the beef and chop its veg', m: 10, late: true },
      { k: 'hob', n: 'Brown the beef all over', m: 10, hold: 5 },
      { ...beefSlow[x], core: 90 },
      { k: 'rest', n: 'Beef out, rest under foil', m: 15, stretch: true, d: 'The liquid makes a good gravy.' },
      { k: 'prep', n: 'Carve the beef', m: 10, late: true, hold: 5 },
    ] })) },
  { id: 'ham', name: 'Ham', cat: 'main', method: 'Boil, then glaze', weight: { pp: 0.2, min: 1, max: 5, mins: kg => 45 * kg + 20 }, probe: 'Centre of the thickest part, clear of any bone.',
    ing: ['Gammon joint|W|kg|meat', 'Honey|10|g|cup', 'English mustard|0||check', 'Cloves|0||check'],
    steps: [
      { k: 'hob', n: 'Simmer the gammon', m: 'weight', nb: 'Carry straight on to the glaze.', hold: 60, d: 'Start in cold water and time it from when it reaches a simmer.' },
      ...glazeHam(true),
    ],
    methods: [
      { id: 'high', name: 'Slow cooker on high, then glaze', needs: 'slow', ing: ['Cider, cola or apple juice|100|ml|drink'],
        steps: [{ ...hamSlow.high, nb: 'Carry straight on to the glaze.' }, ...glazeHam(true)] },
      { id: 'low', name: 'Slow cooker on low overnight, then glaze', needs: 'slow', ing: ['Cider, cola or apple juice|100|ml|drink'],
        steps: [hamSlow.low, ...glazeHam(false)] },
      { id: 'roast', name: 'Roast in foil, then glaze',
        steps: [{ k: 'oven', n: 'Roast the ham in a foil parcel', m: kg => 60 * kg + 30, t: [155, 180, 160], u: 2, nb: 'Carry straight on to the glaze.', hold: 60, d: 'Add a splash of water to the tin and seal the foil well.' }, ...glazeHam(true)] },
    ] },
  { id: 'nutroast', name: 'Nut roast', cat: 'main', veg: true,
    ing: ['Mixed nuts|40|g|cup', 'Chestnut mushrooms|40|g|veg', 'Onions|0.25||veg', 'Breadcrumbs|20|g|cup', 'Vegetarian hard cheese|15|g|chill', 'Eggs|0.25||chill', 'Sage|0.3|sprigs|veg'],
    steps: [
      { k: 'prep', n: 'Make the nut roast and fill the tin', m: 25, nb: 'Cover the tin and refrigerate.', d: 'Fry the onion and mushrooms until dry, then mix with everything else and press into a lined loaf tin.' },
      { k: 'oven', n: 'Bake the nut roast', m: 45, t: [165, 205, 180], u: 1, hold: 20, af: { m: 35, t: 165, fit: 6 }, d: 'Keep it on its own tray, away from the meat.' },
    ] },

  { id: 'pigs', name: 'Pigs in blankets', cat: 'trim', method: 'Oven or air fryer', on: true, probe: 'Middle of the fattest sausage.',
    ing: ['Chipolatas|2||meat', 'Smoked streaky bacon|2|rashers|meat'],
    steps: [
      { k: 'prep', n: 'Roll the sausages in bacon', m: 15, nb: 'Lay on a tray, cover and refrigerate.' },
      { k: 'oven', n: 'Cook the pigs in blankets', core: 75, m: 25, t: [180, 210, 200], u: 1, hold: 25, af: { m: 15, t: 180, fit: 5 }, d: 'Turn once. No pink in the middle.' },
    ],
    methods: [{ id: 'hob', name: 'Fry on the hob', steps: [
      { k: 'prep', n: 'Roll the sausages in bacon', m: 15, nb: 'Lay on a tray, cover and refrigerate.' },
      { k: 'hob', n: 'Fry the pigs in blankets', core: 75, m: 20, hold: 15, d: 'Medium heat, turning often. No pink in the middle.' },
    ] }] },
  { id: 'stuffing', name: 'Stuffing balls', cat: 'trim', on: true,
    ing: ['Sage and onion stuffing mix (170 g)|0.125|packs|cup', 'Vegetable oil|0||check'],
    steps: [
      { k: 'prep', n: 'Make and roll the stuffing balls', m: 15, nb: 'Lay on a greased tray, cover and refrigerate.', d: 'For each 170 g pack, stir in 350 ml boiling water and leave for 5 minutes to thicken. Cool until you can handle it, then roll with damp hands. If your pack says something different, follow that.' },
      { k: 'oven', n: 'Cook the stuffing balls', m: 25, t: [180, 210, 180], u: 1, hold: 25, af: { m: 14, t: 180, fit: 6 }, d: 'On a greased tray. Piping hot in the middle.' },
    ] },
  { id: 'meatballs', name: 'Sausage meat balls', cat: 'trim', on: true, probe: 'Middle of the biggest one.',
    ing: ['Sausage meat|60|g|meat'],
    steps: [
      { k: 'prep', n: 'Roll the sausage meat balls', m: 10, nb: 'Lay on a tray, cover and refrigerate.' },
      { k: 'oven', n: 'Cook the sausage meat balls', core: 75, m: 25, t: [180, 210, 200], u: 1, hold: 25, af: { m: 15, t: 180, fit: 6 }, d: 'Cut one open to check there is no pink.' },
    ] },
  { id: 'prunes', name: 'Prunes in bacon', cat: 'trim', on: true,
    ing: ['Pitted prunes|2||cup', 'Smoked streaky bacon|1|rashers|meat'],
    steps: [
      { k: 'prep', n: 'Roll the prunes in bacon', m: 10, nb: 'Lay on a tray, cover and refrigerate.', d: 'Half a rasher each, join side down.' },
      { k: 'oven', n: 'Cook the prunes in bacon', m: 20, t: [180, 210, 200], u: 1, hold: 25, af: { m: 11, t: 180, fit: 6 } },
    ] },
  { id: 'yorkshires', name: 'Yorkshire puddings', cat: 'trim', veg: true,
    ing: ['Plain flour|20|g|cup', 'Eggs|0.5||chill', 'Milk|30|ml|chill', 'Vegetable oil|0||check'],
    steps: [
      { k: 'prep', n: 'Make the Yorkshire batter', m: 10, nb: 'Refrigerate in a jug and stir before using.' },
      { k: 'oven', n: 'Bake the Yorkshires', m: 25, t: [200, 220, 210], u: 2, hold: 5, af: { m: 16, t: 200, fit: 4, manual: true }, d: 'Heat the oil in the tin until smoking, pour in the batter fast and keep the door shut.' },
    ] },

  { id: 'potatoes', name: 'Roast potatoes', cat: 'veg', on: true, veg: true,
    ing: ['Maris Piper potatoes|250|g|veg', 'Vegetable oil or goose fat|15|ml|cup', 'Sea salt|0||check'],
    steps: [
      { k: 'prep', n: 'Peel and halve the potatoes', m: 25, nb: 'Keep in a pan of cold water, somewhere cool.' },
      { k: 'hob', n: 'Boil the potatoes', m: 20, hold: 5, d: 'Start in cold salted water. They are ready when the edges are soft.' },
      { k: 'rest', n: 'Drain, shake and leave potatoes to steam dry', m: 15, stretch: true, hold: 5, d: 'Rough up the edges. Put the tin of fat in the oven to get hot.' },
      { k: 'oven', n: 'Roast the potatoes', m: 50, t: [190, 210, 205], u: 3, hold: 10, af: { m: 30, t: 200, fit: 3, manual: true }, d: 'Into hot fat, and turn once halfway.' },
    ] },
  { id: 'parsnips', name: 'Roast parsnips', cat: 'veg', on: true, veg: true,
    ing: ['Parsnips|100|g|veg', 'Honey|4|g|cup', 'Olive oil|0||check'],
    steps: [
      { k: 'prep', n: 'Peel and chop the parsnips', m: 10, nb: 'Keep in cold water in the fridge and dry well before roasting.' },
      { k: 'oven', n: 'Roast the parsnips', m: 35, t: [180, 210, 200], u: 1, hold: 10, af: { m: 20, t: 190, fit: 5 }, d: 'Add the honey for the last 10 minutes.' },
    ] },
  { id: 'carrots', name: 'Boiled carrots', cat: 'veg', method: 'Boil on the hob', on: true, veg: true,
    ing: ['Carrots|80|g|veg', 'Butter|3|g|chill'],
    steps: [
      { k: 'prep', n: 'Peel and chop the carrots', m: 10, nb: 'Keep in cold water in the fridge.' },
      { k: 'hob', n: 'Boil the carrots', m: 20, hold: 10, d: 'Includes coming up to the boil.' },
    ],
    methods: [{ id: 'roast', name: 'Roast, oven or air fryer', steps: [
      { k: 'prep', n: 'Peel and chop the carrots', m: 10, nb: 'Keep in cold water in the fridge.' },
      { k: 'oven', n: 'Roast the carrots', m: 40, t: [180, 210, 200], u: 1, hold: 15, af: { m: 20, t: 190, fit: 4 } },
    ] }, { id: 'micro', name: 'Microwave', steps: [
      { k: 'prep', n: 'Peel and chop the carrots', m: 10, nb: 'Keep in cold water in the fridge.' },
      { k: 'micro', n: 'Microwave the carrots', m: 10, hold: 5, d: 'Covered, with a splash of water. Stir halfway.' },
    ] }] },
  { id: 'quickcarrots', name: 'Quick carrots', cat: 'veg', method: 'Hob', on: true, veg: true,
    ing: ['Carrots|80|g|veg', 'Butter|3|g|chill'],
    steps: [
      { k: 'prep', n: 'Slice the quick carrots thinly', m: 10, nb: 'Keep in cold water in the fridge.' },
      { k: 'hob', n: 'Cook the quick carrots', m: 5, hold: 5, d: 'Have the water boiling first. Still with some bite.' },
    ],
    methods: [{ id: 'micro', name: 'Microwave', steps: [
      { k: 'prep', n: 'Slice the quick carrots thinly', m: 10, nb: 'Keep in cold water in the fridge.' },
      { k: 'micro', n: 'Microwave the quick carrots', m: 5, hold: 5, d: 'Covered, with a splash of water.' },
    ] }] },
  { id: 'beans', name: 'Green beans', cat: 'veg', method: 'Boil on the hob', on: true, veg: true,
    ing: ['Green beans|60|g|veg'],
    steps: [
      { k: 'prep', n: 'Trim the green beans', m: 5, nb: 'Bag and refrigerate.' },
      { k: 'hob', n: 'Cook the green beans', m: 20, hold: 5, d: 'Includes coming up to the boil. For more bite, cut the time to 10 minutes.' },
    ],
    methods: [{ id: 'micro', name: 'Microwave', steps: [
      { k: 'prep', n: 'Trim the green beans', m: 5, nb: 'Bag and refrigerate.' },
      { k: 'micro', n: 'Microwave the green beans', m: 5, hold: 5, d: 'Covered, with a splash of water. Stir halfway.' },
    ] }] },
  { id: 'sprouts', name: 'Sliced sprouts with bacon and sage', cat: 'veg', method: 'Fry on the hob', on: true,
    credit: 'Based on Jamie Oliver’s “Brussels with hustle”',
    ing: ['Brussels sprouts|84|g|veg', 'Smoked streaky bacon|0.67|rashers|meat', 'Sage|0.34|sprigs|veg', 'Butter|5|g|chill', 'Garlic|0.34|cloves|veg', 'Worcestershire sauce|0.34|tbsp|cup', 'Olive oil|0||check'],
    steps: [
      { k: 'prep', n: 'Finely slice the sprouts and bacon', m: 10, nb: 'Bag the sprouts and bacon separately and refrigerate.', d: 'A food processor slicing disc is quickest.' },
      { k: 'hob', n: 'Fry the bacon and sage, then the sprouts', m: 20, hold: 5, d: 'Crisp the bacon and sage in oil and butter for 5 to 10 minutes. Add damp sprouts, turn the heat up, cover and cook for about 10 minutes. Off the heat, stir in Worcestershire sauce and crushed raw garlic.' },
    ],
    methods: [{ id: 'roast', name: 'Roast, oven or air fryer', steps: [
      { k: 'prep', n: 'Trim and halve the sprouts, slice the bacon', m: 10, nb: 'Bag the sprouts and bacon separately and refrigerate.' },
      { k: 'oven', n: 'Roast the sprouts and bacon', m: 25, t: [180, 210, 200], u: 1, hold: 10, af: { m: 15, t: 190, fit: 5 }, d: 'Toss in oil with the sage. Shake halfway, and finish with Worcestershire sauce and garlic.' },
    ] }] },
  { id: 'cabbage', name: 'Braised red cabbage', cat: 'veg', method: 'Hob', veg: true,
    ing: ['Red cabbage|0.125||veg', 'Apples|0.25||veg', 'Onions|0.125||veg', 'Red wine vinegar|10|ml|cup', 'Brown sugar|8|g|cup'],
    steps: [
      { k: 'prep', n: 'Shred the red cabbage, apple and onion', m: 15, nb: 'Carry straight on to the hob.' },
      { k: 'hob', n: 'Braise the red cabbage', m: 90, hold: 60, nb: 'Cool and refrigerate. It tastes better the next day.', d: 'Low heat, lid on, stirring now and then.' },
      { k: 'hob', n: 'Reheat the red cabbage', m: 15, hold: 20, onlyNb: true, d: 'Until piping hot.' },
    ],
    methods: [{ id: 'high', name: 'Slow cooker on high', needs: 'slow', steps: [
      { k: 'prep', n: 'Shred the red cabbage, apple and onion', m: 15, nb: 'Bag and refrigerate.' },
      { k: 'slow', n: 'Slow cook the red cabbage', m: 240, setting: 'High', hold: 60 },
    ] }] },
  { id: 'caulicheese', name: 'Cauliflower cheese', cat: 'veg', veg: true,
    ing: ['Cauliflower|0.17||veg', 'Milk|75|ml|chill', 'Mature cheddar|25|g|chill', 'Butter|7|g|chill', 'Plain flour|7|g|cup'],
    steps: [
      { k: 'hob', n: 'Boil the cauliflower', m: 10, nb: 'Drain well and carry straight on.', hold: 60 },
      { k: 'prep', n: 'Make the cheese sauce and fill the dish', m: 20, nb: 'Cool, cover and refrigerate.' },
      { k: 'oven', n: 'Bake the cauliflower cheese', m: 35, t: [180, 205, 190], u: 2, hold: 15, af: { m: 20, t: 180, fit: 3, manual: true } },
    ] },

  { id: 'gravy', name: 'Giblet gravy', cat: 'sauce', method: 'Simmer on the hob', on: true,
    ing: ['Carrots|25|g|veg', 'Onions|0.25||veg', 'Garlic|0.5|cloves|veg', 'Rosemary|0.25|sprigs|veg', 'Sage|0.25|sprigs|veg', 'Red wine|30|ml|drink', 'Turkey giblets (or chicken wings)|0||check', 'Cornflour|0||check'],
    steps: [
      { k: 'prep', n: 'Chop the gravy veg', m: 10, nb: 'Carry straight on to roasting.' },
      { k: 'oven', n: 'Roast the giblets, veg and herbs', m: 30, t: [155, 210, 180], u: 1, hold: 30, nb: 'Carry straight on to the hob.' },
      { k: 'hob', n: 'Simmer the gravy stock', m: 120, hold: 60, nb: 'Strain, cool quickly and refrigerate.', d: 'Add the red wine, let it bubble, then cover with water. Longer is fine.' },
      { k: 'hob', n: 'Finish the gravy', m: 10, hold: 10, d: 'Strain if you have not already. Add the turkey juices, thicken with cornflour mixed into cold water, and bring to a full boil.' },
    ],
    methods: [{ id: 'slow', name: 'Slow cooker', needs: 'slow', steps: [
      { k: 'prep', n: 'Chop the gravy veg', m: 10, nb: 'Carry straight on to roasting.' },
      { k: 'oven', n: 'Roast the giblets, veg and herbs', m: 30, t: [155, 210, 180], u: 1, hold: 30, nb: 'Carry straight on to the slow cooker.' },
      { k: 'slow', n: 'Slow cook the gravy stock', m: 240, setting: 'High', hold: 60, nb: 'Strain, cool quickly and refrigerate.', d: 'Boil the red wine first, then add it with enough hot water to cover.' },
      { k: 'hob', n: 'Finish the gravy', m: 10, hold: 10, d: 'Strain if you have not already. Add the turkey juices, thicken with cornflour mixed into cold water, and bring to a full boil.' },
    ] }] },
  { id: 'cranberry', name: 'Cranberry sauce', cat: 'sauce', method: 'Hob', veg: true,
    ing: ['Cranberries|35|g|veg', 'Caster sugar|12|g|cup', 'Oranges|0.13||veg'],
    steps: [
      { k: 'hob', n: 'Make the cranberry sauce', m: 15, hold: 240, nb: 'Cool and refrigerate. Serve cold.', d: 'Simmer until the berries burst. It thickens as it cools.' },
    ],
    methods: [{ id: 'micro', name: 'Microwave', steps: [
      { k: 'micro', n: 'Microwave the cranberry sauce', m: 10, hold: 240, nb: 'Cool and refrigerate. Serve cold.', d: 'Use a big bowl, as it bubbles up. Stir every few minutes until the berries burst.' },
    ] }] },
  { id: 'bread', name: 'Bread sauce', cat: 'sauce', veg: true,
    ing: ['Milk|70|ml|chill', 'Breadcrumbs|14|g|cup', 'Onions|0.125||veg', 'Cloves|0||check', 'Bay leaves|0||check'],
    steps: [
      { k: 'hob', n: 'Infuse the milk and make the bread sauce', m: 30, hold: 30, nb: 'Cool, cover and refrigerate.' },
      { k: 'hob', n: 'Reheat the bread sauce', m: 5, hold: 10, onlyNb: true, d: 'Loosen with a splash of milk.' },
    ] },

  { id: 'salmon', name: 'Smoked salmon and blinis', cat: 'starter',
    ing: ['Smoked salmon|50|g|meat', 'Blinis|4||cup', 'Crème fraîche|20|ml|chill', 'Lemons|0.17||veg', 'Dill|0.5|sprigs|veg'],
    steps: [{ k: 'prep', n: 'Plate the smoked salmon and blinis', m: 15, late: true, hold: 15 }] },
  { id: 'prawn', name: 'Prawn cocktail', cat: 'starter',
    ing: ['Cooked prawns|65|g|meat', 'Little gem lettuce|0.34||veg', 'Mayonnaise|25|g|cup', 'Ketchup|8|g|cup', 'Lemons|0.17||veg'],
    steps: [
      { k: 'prep', n: 'Mix the Marie Rose sauce', m: 5, nb: 'Cover and refrigerate.' },
      { k: 'prep', n: 'Assemble the prawn cocktails', m: 15, late: true, hold: 15 },
    ] },

  { id: 'xmaspud', name: 'Christmas pudding', cat: 'pud', method: 'Steam on the hob', veg: true,
    ing: ['Christmas pudding|100|g|cup', 'Brandy|8|ml|drink'],
    steps: [{ k: 'hob', n: 'Steam the Christmas pudding', m: 120, hold: 30, d: 'Top up the water as it cooks.' }],
    methods: [{ id: 'micro', name: 'Microwave', steps: [
      { k: 'micro', n: 'Microwave the Christmas pudding', m: 5, setting: 'Use the power on the label', hold: 5, d: 'Go by the time on the label, as it depends on the size. Take off any foil or metal, cover loosely and stay with it: the sugar and alcohol can burn if it overheats. Heat small puddings one at a time.' },
      { k: 'rest', n: 'Leave the pudding to stand', m: 5, stretch: true, d: 'Check it is piping hot in the middle.' },
    ] }] },
  { id: 'brandybutter', name: 'Brandy butter', cat: 'pud', veg: true,
    ing: ['Butter|15|g|chill', 'Icing sugar|15|g|cup', 'Brandy|5|ml|drink'],
    steps: [{ k: 'prep', n: 'Beat the brandy butter', m: 10, nb: 'Cover and refrigerate.' }] },
  { id: 'trifle', name: 'Sherry trifle', cat: 'pud',
    ing: ['Trifle sponges|1||cup', 'Frozen mixed berries|50|g|veg', 'Custard|75|ml|chill', 'Double cream|50|ml|chill', 'Sherry|12|ml|drink'],
    steps: [
      { k: 'prep', n: 'Layer the trifle', m: 20, nb: 'Cover and refrigerate. Add the cream on the day.' },
      { k: 'prep', n: 'Whip the cream and top the trifle', m: 10 },
    ] },
  { id: 'cheese', name: 'Cheeseboard', cat: 'pud', veg: true,
    ing: ['Cheese selection|60|g|chill', 'Crackers for cheese|25|g|cup', 'Grapes|40|g|veg', 'Chutney|0||check'],
    steps: [{ k: 'prep', n: 'Lay out the cheeseboard', m: 10, help: true, hold: 180, d: 'Out of the fridge at least an hour before eating.' }] },

  { id: 'table', name: 'Lay the table', cat: 'table', on: true,
    ing: ['Christmas crackers|1||table', 'Napkins|1||table'],
    steps: [{ k: 'prep', n: 'Lay the table', m: 15, help: true, nb: 'Leave it set, with serving spoons and dishes out.' }] },
  { id: 'drinks', name: 'Drinks', cat: 'table',
    ing: ['Sparkling wine|0.2|bottles|drink', 'Soft drinks|0||check', 'Ice|0||check'],
    steps: [
      { k: 'prep', n: 'Put the drinks in to chill', m: 5, help: true, nb: 'Leave them in the fridge, or somewhere cold outside.' },
      { k: 'prep', n: 'Open and pour the drinks', m: 10, help: true, late: true, hold: 20 },
    ] },
  { id: 'tidy', name: 'Wash up as you go', cat: 'table', ends: 35,
    ing: ['Washing-up liquid|0||check', 'Bin bags|0||check'],
    steps: [{ k: 'prep', n: 'Wash up and clear the worktops', m: 20, help: true, late: true, hold: 60, d: 'Makes room for carving and dishing up.' }] },
  { id: 'clear', name: 'Clear the table after mains', cat: 'table', ends: 'after',
    ing: ['Dishwasher tablets|0||check', 'Food boxes for leftovers|0||check'],
    steps: [{ k: 'prep', n: 'Clear the table and put leftovers away', m: 15, help: true, late: true, hold: 30, d: 'Cool leftovers and get them in the fridge within two hours.' }] },
];
