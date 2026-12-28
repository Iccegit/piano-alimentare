// Valori per porzione pubblicati da McDonald's Italia nelle schede prodotto di www.mcdonalds.it.
// Rilevati il 28/12/2026 tramite motore di ricerca: il sito non consente la lettura automatica.
// Controllo: test/motore.test.js verifica che le kcal tornino con proteine, carboidrati e grassi.
// Allergeni volutamente assenti: non sono stati letti dalla fonte. Aggiungere `allergeni: [...]` solo dopo verifica.
export const FONTE_MC = "Valori per porzione dalle schede di mcdonalds.it, rilevati il 28/12/2026.";
const SITO = 'https://www.mcdonalds.it/prodotti/';
// id, nome, kcal, proteine, carboidrati, grassi, sale, pagina
const GRUPPI = {
  Panini: [
    ['hamburger', 'Hamburger', 258, 13, 29, 9.4, 1.1, 'panini/hamburger'],
    ['cheeseburger', 'Cheeseburger', 306, 16, 30, 13, 1.6, 'panini/cheeseburger'],
    ['double-cheeseburger', 'Double Cheeseburger', 457, 27, 31, 24, 2.4, 'panini/double-cheeseburger'],
    ['big-mac', 'Big Mac', 544, 27, 42, 29, 2.3, 'panini/big-mac'],
    ['big-tasty', 'Big Tasty', 638, 33, 42, 37, 2.4, 'panini/big-tasty'],
    ['double-big-tasty', 'Double Big Tasty', 980, 57, 45, 63, 3.4, 'panini/double-big-tasty'],
    ['crispy-mcbacon', 'Crispy McBacon', 510, 28, 32, 29, 2.2, 'panini/crispy-mcbacon'],
    ['gran-crispy-mcbacon', 'Gran Crispy McBacon', 750, 41, 40, 47, 3.8, 'panini/gran-crispy-mcbacon'],
    ['chickenburger', 'Chickenburger', 323, 12, 37, 14, 1.4, 'panini/chickenburger'],
    ['mcchicken', 'McChicken', 446, 21, 46, 19, 2.3, 'panini/mcchicken'],
    ['filet-o-fish', 'Filet-O-Fish', 327, 15, 36, 14, 1.5, 'panini/filet-o-fish'],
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
    ['patatine-medie', 'Patatine medie', 327, 4.3, 39, 16, 0.29, 'patatine/patatine'],
    ['patatine-grandi', 'Patatine grandi', 428, 5.6, 51, 21, 0.38, 'patatine/patatine-grandi'],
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
  ],
  // La scheda indica 168 kcal per porzione e 42 kcal per 100 ml: la porzione corrisponde quindi a circa 0,4 l.
  Bevande: [
    ['coca-cola', 'Coca-Cola (circa 0,4 l)', 168, 0, 42, 0, 0, 'bevande/coca-cola'],
    ['coca-cola-zero', 'Coca-Cola Zero', 0, 0, 0, 0, 0, 'bevande/coca-cola-zero'],
  ],
  Dolci: [
    ['sundae', 'Sundae fiordilatte, senza topping', 155, 4.1, 26, 4.1, 0.16, 'gelati-e-dessert/sundae-fiordilatte'],
    ['mcflurry-oreo', 'McFlurry Oreo', 275, 6.5, 45, 7.7, 0.38, 'gelati-e-dessert/mcflurry-oreo'],
    ['mcflurry-smarties', 'McFlurry Smarties', 376, 7, 60, 12, 0.26, 'gelati-e-dessert/mcflurry-smarties'],
  ],
};
export const PRODOTTI = Object.entries(GRUPPI).flatMap(([cat, r]) => r.map(([id, nome, kcal, p, c, g, sale, pagina]) => ({ id, nome, cat, v: [kcal, p, c, g], sale, pagina: SITO + pagina })));
