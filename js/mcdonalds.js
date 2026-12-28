// Valori per porzione pubblicati da McDonald's Italia nelle schede prodotto di www.mcdonalds.it.
// Rilevati il 28/12/2026 tramite motore di ricerca: il sito non consente la lettura automatica.
// Controllo: test/motore.test.js verifica che le kcal tornino con proteine, carboidrati e grassi.
// Allergeni volutamente assenti: non sono stati letti dalla fonte. Aggiungere `allergeni: [...]` solo dopo verifica.
export const FONTE_MC = "Valori per porzione dalle schede di mcdonalds.it, rilevati il 28/12/2026.";
export const ALLERGENI_MC = 'https://www.mcdonalds.it/allergeni';
const SITO = 'https://www.mcdonalds.it/prodotti/';
// id, nome, kcal, proteine, carboidrati, grassi, sale, pagina
const GRUPPI = {
  Panini: [
    ['hamburger', 'Hamburger', 258, 13, 29, 9.4, 1.1, 'panini/hamburger'],
    ['cheeseburger', 'Cheeseburger', 306, 16, 30, 13, 1.6, 'panini/cheeseburger'],
    ['double-cheeseburger', 'Double Cheeseburger', 457, 27, 31, 24, 2.4, 'panini/double-cheeseburger'],
    ['big-mac', 'Big Mac', 544, 27, 42, 29, 2.3, 'panini/big-mac'],
    ['mcroyal-deluxe', 'McRoyal Deluxe', 546, 30, 35, 31, 1.8, 'panini/mcroyal-deluxe'],
    ['big-tasty', 'Big Tasty', 638, 33, 42, 37, 2.4, 'panini/big-tasty'],
    ['big-tasty-bacon', 'Big Tasty Bacon', 673, 35, 42, 40, 2.7, 'panini/big-tasty-bacon'],
    ['big-tasty-tex-mex', 'Big Tasty Tex Mex', 813, 33, 54, 51, 3, 'panini/big-tasty-tex-mex'],
    ['double-big-tasty', 'Double Big Tasty', 980, 57, 45, 63, 3.4, 'panini/double-big-tasty'],
    ['double-big-tasty-bacon', 'Double Big Tasty Bacon', 1046, 60, 45, 69, 4.2, 'panini/double-big-tasty-bacon'],
    ['double-big-tasty-tex-mex', 'Double Big Tasty Tex Mex', 1134, 58, 55, 75, 4.3, 'panini/double-big-tasty-tex-mex'],
    ['crispy-mcbacon', 'Crispy McBacon', 510, 28, 32, 29, 2.2, 'panini/crispy-mcbacon'],
    ['gran-crispy-mcbacon', 'Gran Crispy McBacon', 750, 41, 40, 47, 3.8, 'panini/gran-crispy-mcbacon'],
    ['chickenburger', 'Chickenburger', 323, 12, 37, 14, 1.4, 'panini/chickenburger'],
    ['mcchicken', 'McChicken', 446, 21, 46, 19, 2.3, 'panini/mcchicken'],
    ['mccrunchy-chicken', 'McCrunchy Chicken', 359, 17, 44, 12, 1.9, 'panini/mccrunchy-chicken'],
    ['mccrunchy-chicken-bacon', 'McCrunchy Chicken Bacon', 454, 22, 42, 21, 3, 'panini/mccrunchy-chicken-bacon'],
    ['double-chicken-bbq', 'Double Chicken BBQ', 574, 23, 65, 24, 2.7, 'panini/double-chicken-bbq'],
    ['filet-o-fish', 'Filet-O-Fish', 327, 15, 36, 14, 1.5, 'panini/filet-o-fish'],
    ['mctoast', 'McToast', 252, 13, 27, 9.6, 1.5, 'panini/mctoast-novita'],
    ['gluten-free-burger', 'Gluten Free Burger', 457, 24, 33, 25, 2.2, 'panini/gluten-free-burger'],
    ['crispy-mcwrap', 'Crispy McWrap', 756, 39, 38, 49, 3.8, 'panini/crispy-mcwrap'],
    ['mcwrap-grana', 'McWrap pollo croccante e Grana Padano', 559, 27, 50, 27, 2.4, 'panini/mcwrap-con-petto-di-pollo-croccante-e-grana-padano-dop'],
    ['mcwrap-parmigiano', 'McWrap pollo croccante e Parmigiano', 535, 27, 49, 25, 2.7, 'panini/mcwrap-con-petto-di-pollo-croccante-e-parmigiano-reggiano-dop'],
  ],
  'Nuggets e patatine': [
    ['nuggets-4', 'Chicken McNuggets x4', 175, 11, 14, 8.3, 0.81, 'chicken-mcnuggets/chicken-mcnuggets-x4'],
    ['nuggets-6', 'Chicken McNuggets x6', 262, 16, 21, 12, 1.2, 'chicken-mcnuggets/chicken-mcnuggets-x6'],
    ['nuggets-9', 'Chicken McNuggets x9', 393, 25, 31, 19, 1.8, 'chicken-mcnuggets/chicken-mcnuggets-x9'],
    ['nuggets-20', 'Chicken McNuggets x20', 873, 55, 68, 42, 4.1, 'chicken-mcnuggets/chicken-mcnuggets-x20'],
    ['wings-3', 'Chicken Wings (circa 3 pezzi)', 221, 21, 7.3, 12, 2.1, 'nuggets-sfiziosita-e-salse/chicken-wings'],
    ['wings-12', 'Chicken Wings x12', 921, 81, 29, 53, 8, 'nuggets-sfiziosita-e-salse/chicken-wings-x12'],
    ['strips-3', 'McCrunchy Chicken Strips x3', 320, 22, 25, 15, 2.3, 'nuggets-sfiziosita-e-salse/mccrunchy-chicken-strips-x3'],
    ['panzerotti-3', 'Panzerotti x3', 260, 7, 30, 12, 1.2, 'nuggets-sfiziosita-e-salse/panzerotti-x3'],
    ['patatine-piccole', 'Patatine piccole (Happy Meal)', 226, 3, 27, 11, 0.2, 'patatine/patate-regolari'],
    ['patatine-medie', 'Patatine medie', 327, 4.3, 39, 16, 0.29, 'patatine/patatine'],
    ['patatine-grandi', 'Patatine grandi', 428, 5.6, 51, 21, 0.38, 'patatine/patatine-grandi'],
    ['ricche-bacon', 'Le Ricche Cheese & Bacon', 428, 11, 42, 23, 1.6, 'patatine/le-ricche-cheesebacon'],
  ],
  Insalate: [
    ['insalata-mista', 'Insalata mista', 88, 3.4, 12, 2, 0.45, 'insalate/insalata-mista'],
    ['insalata-pollo', 'Insalata con pollo croccante, pomodoro e Parmigiano', 313, 23, 17, 17, 1.3, 'insalate/insalata-con-petto-di-pollo-croccante-pomodoro-di-pachino-igp-e-parmigiano-reggiano-dop'],
  ],
  Salse: [
    ['ketchup', 'Ketchup', 33, 0.5, 7.4, 0.1, 0.59, 'salse/ketchup'],
    ['maionese', 'Maionese', 175, 0.2, 0.8, 19, 0.19, 'salse/maionese'],
    ['barbecue', 'Salsa barbecue', 48, 0.2, 11, 0.3, 0.47, 'salse/salsa-barbecue'],
    ['agrodolce', 'Salsa agrodolce', 51, 0.1, 12, 0.3, 0.31, 'salse/salsa-agrodolce'],
    ['honey-mustard', 'Honey Mustard, senape al miele', 127, 1, 5, 11, 0.71, 'nuggets-sfiziosita-e-salse/honey-mustard-senape-al-miele'],
    ['maionese-cacio-pepe', 'Maionese al cacio e pepe', 190, 0.5, 2.7, 19.5, 0.75, 'nuggets-sfiziosita-e-salse/maionese-al-cacio-e-pepe'],
  ],
  // La scheda indica 168 kcal per porzione e 42 kcal per 100 ml: la porzione corrisponde quindi a circa 0,4 l.
  Bevande: [
    ['coca-cola', 'Coca-Cola (circa 0,4 l)', 168, 0, 42, 0, 0, 'bevande/coca-cola'],
    ['coca-cola-zero', 'Coca-Cola Zero', 0, 0, 0, 0, 0, 'bevande/coca-cola-zero'],
    ['fanta', 'Fanta (circa 0,4 l)', 192, 0, 47, 0, 0, 'bevande/fanta'],
    ['te-limone-zero', 'Lipton Ice Tea limone zero', 3, 0, 0, 0, 0.08, 'bevande/lipton-ice-tea-limone-zero'],
    ['te-pesca-zero', 'Lipton Ice Tea pesca zero', 3, 0, 0, 0, 0.1, 'bevande/lipton-ice-tea-pesca-zero'],
  ],
  Dolci: [
    ['sundae', 'Sundae fiordilatte, senza topping', 155, 4.1, 26, 4.1, 0.16, 'gelati-e-dessert/sundae-fiordilatte'],
    ['sundae-cioccolato', 'Sundae cioccolato', 278, 5.5, 46, 8.2, 0.37, 'gelati-e-dessert/sundae-cioccolato'],
    ['sundae-caramello', 'Sundae caramello', 286, 4.7, 53, 6.1, 0.28, 'gelati-e-dessert/sundae-caramello'],
    ['sundae-caffe', 'Sundae caffè', 148, 3.9, 25, 3.9, 0.16, 'gelati-e-dessert/sundae-caffe'],
    ['cono', 'Cono gelato', 140, 3.6, 24, 3.6, 0.14, 'gelati-e-dessert/cono'],
    ['mcflurry-oreo', 'McFlurry Oreo', 275, 6.5, 45, 7.7, 0.38, 'gelati-e-dessert/mcflurry-oreo'],
    ['mcflurry-smarties', 'McFlurry Smarties', 376, 7, 60, 12, 0.26, 'gelati-e-dessert/mcflurry-smarties'],
    ['mcflurry-baci', 'McFlurry Baci Perugina', 385, 8, 42, 20, 0.22, 'gelati-e-dessert/mcflurry-baci-perugina'],
    ['milkshake-cioccolato', 'Milkshake cioccolato', 244, 6.9, 43, 4.8, 0.36, 'gelati-e-dessert/milkshake-cioccolato'],
  ],
  'McCafé': [
    ['croissant-vuoto', 'Croissant vuoto', 287, 5.7, 28, 16, 0.53, 'mccafe/croissant/croissant-vuoto'],
    ['croissant-crema', 'Croissant alla crema', 301, 5.7, 34, 15, 0.58, 'mccafe/croissant/croissant-alla-crema-novita'],
    ['croissant-cacao', 'Croissant con crema al cacao e nocciole', 382, 7.4, 39, 21, 0.8, 'mccafe/croissant/croissant-con-crema-al-cacao-e-nocciole-novita'],
    ['muffin-cioccolato', 'Muffin cioccolato', 320, 6, 34, 17, 0.71, 'mccafe/muffin/muffin-cioccolato'],
    ['donut-cioccolato', 'Donut cioccolato', 275, 4.3, 24, 18, 1.6, 'mccafe/donut/donut-cioccolato'],
    ['cappuccino', 'Cappuccino, senza zucchero', 82, 3.9, 4.9, 5.2, 0.11, 'mccafe/caffetteria-calda/cappuccino'],
  ],
};
export const PRODOTTI = Object.entries(GRUPPI).flatMap(([cat, r]) => r.map(([id, nome, kcal, p, c, g, sale, pagina]) => ({ id, nome, cat, v: [kcal, p, c, g], sale, pagina: SITO + pagina })));
/** Menu pronti per il pranzo dei feriali: un tocco dal menu della settimana. */
export const MENU_RAPIDI = [
  { nome: 'Double Cheeseburger, patatine piccole, bibita zero', ordine: { 'double-cheeseburger': 1, 'patatine-piccole': 1, 'coca-cola-zero': 1 } },
  { nome: 'Chickenburger, patatine piccole, bibita zero', ordine: { chickenburger: 1, 'patatine-piccole': 1, 'coca-cola-zero': 1 } },
];
