# Christmas dinner

Cooking Christmas dinner made fun and easy: https://mattwalmsley.github.io/christmas-dinner/

A website that plans Christmas dinner. Tick your dishes, say when you want to eat and what kitchen you have, and it gives you:

- a shopping list scaled to your guests, with quantities merged across dishes
- a running order worked backwards from sitting down, sharing out ovens, hob rings, air fryer compartments, slow cookers, named cooks and helpers
- a choice of cooking methods for each meat, including slow cooking and turkey foil times
- a night-before list, with how to store each thing
- printable sheets: shopping list, fridge door sheet, running order, night-before list, oven and hob sheet, dish cards

Tick jobs off as you cook and each one lights a bulb on the fairy lights. There is also snow, a dinner countdown and a cracker to pull. Animations stay off for anyone whose device asks for reduced motion.

In Kitchen, drag dishes between the oven, hob, air fryer, slow cooker and microwave, or to the night before. Drag jobs in the plan to rearrange them or hand them to someone else, and snooze the next job in cooking mode. Every time can be changed, and you can add your own dishes and recipe links. Plans are saved in your browser only. "Save or open" downloads the whole plan as a file, which can be opened again on another device or next year. "Copy link to share" puts the plan in the link itself.

## Changing the defaults

Dishes, quantities, times and temperatures are all in `js/data.js`, with the format explained at the top.

## Running it

There is nothing to build. `npm start` serves it at http://localhost:8000 and `npm test` checks the planner.

## Publishing

In the repository's Settings, under Pages, set Source to "GitHub Actions". Each push to `main` then runs the tests and publishes the site.

Font: Schibsted Grotesk, under the SIL Open Font License (`fonts/OFL.txt`).

On the day, the Plan tab compares what you have ticked with the schedule. Jobs left unticked are treated as a question, so you can do several and tick them together. It shows when dinner is likely to be ready and can move it back. Meat jobs show the temperature to reach in the middle.
