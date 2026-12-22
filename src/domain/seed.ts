import { DEFAULT_CONFIG, cloneConfig } from "./config";
import {
  ensureHorizon,
  evaluateOffers,
  instantiateAddonDraft,
  lockMeal,
  makeMeal,
  nextId,
  processClock,
  providerLadder,
  redeemMealDraft,
  windowFor,
} from "./engine";
import { mulberry32 } from "./delivery";
import { addDays, dateOf, dayDiff, dow, type DateStr } from "./time";
import type {
  Addon,
  AppState,
  DietType,
  MenuTable,
  Mode,
  Pass,
  Provider,
  Slot,
  Student,
  Variant,
} from "./types";

/** Sample data only. All names, providers and numbers below are fictional and labelled as such in the UI. */
export const DEMO_CLOCK = "2026-12-22T19:00"; // Tuesday evening
export const AARAV = "s_aarav";
export const MEERA = "s_meera";
export const KARAN = "s_karan";

const IMG = {
  thali: "/images/thali-veg.jpg",
  light: "/images/thali-light.jpg",
  paneer: "/images/paneer-thali.jpg",
  jain: "/images/jain-thali.jpg",
  rajma: "/images/rajma-chawal.jpg",
  khichdi: "/images/khichdi.jpg",
  chicken: "/images/chicken-curry.jpg",
  egg: "/images/egg-curry.jpg",
  mutton: "/images/mutton.jpg",
  poha: "/images/poha.jpg",
  idli: "/images/idli.jpg",
  oats: "/images/oats-upma.jpg",
  millet: "/images/millet-bowl.jpg",
  sprouts: "/images/sprouts-bowl.jpg",
  banana: "/images/banana.jpg",
  fruit: "/images/fruit-cup.jpg",
  curd: "/images/curd.jpg",
  milk: "/images/milk.jpg",
  eggs: "/images/eggs.jpg",
  paneerCubes: "/images/paneer-cubes.jpg",
  dryfruit: "/images/dry-fruits.jpg",
  chana: "/images/chana.jpg",
  mess: "/images/mess.jpg",
};

type VariantSeed = Partial<Variant> & Pick<Variant, "id" | "providerId" | "slot" | "name" | "description" | "image">;
const mkVariant = (v: VariantSeed): Variant => ({
  isStandard: false,
  premium: 0,
  containsMeat: false,
  containsEgg: false,
  containsDairy: false,
  veganOk: false,
  jainOk: false,
  allergensContains: [],
  allergensMay: [],
  ingredients: [],
  minQty: 0,
  available: true,
  ...v,
});

type AddonSeed = Partial<Addon> & Pick<Addon, "id" | "providerId" | "name" | "detail" | "price" | "image">;
const mkAddon = (a: AddonSeed): Addon => ({
  tempSensitive: false,
  containsEgg: false,
  containsDairy: false,
  containsMeat: false,
  veganOk: false,
  jainOk: false,
  allergensContains: [],
  allergensMay: [],
  available: true,
  ...a,
});

const ADDON_TEMPLATES: Record<string, Omit<AddonSeed, "id" | "providerId">> = {
  banana: { name: "Banana", detail: "1 fresh banana", price: 6, image: IMG.banana, veganOk: true, jainOk: true },
  fruit: { name: "Seasonal Fruit Cup", detail: "Papaya, apple or guava, 120 g", price: 25, image: IMG.fruit, veganOk: true, jainOk: true },
  curd: { name: "Fresh Curd", detail: "100 g cup, kept chilled", price: 15, image: IMG.curd, tempSensitive: true, containsDairy: true, allergensContains: ["milk"] },
  milk: { name: "Milk", detail: "200 ml sealed pack", price: 15, image: IMG.milk, tempSensitive: true, containsDairy: true, allergensContains: ["milk"] },
  eggs: { name: "Boiled Eggs x2", detail: "Sealed separately", price: 14, image: IMG.eggs, tempSensitive: true, containsEgg: true, allergensContains: ["egg"] },
  sprouts: { name: "Sprouts Chaat", detail: "Moong sprouts with lemon", price: 20, image: IMG.sprouts, tempSensitive: true, veganOk: true },
  paneer: { name: "Paneer Cubes", detail: "50 g, plain", price: 30, image: IMG.paneerCubes, tempSensitive: true, containsDairy: true, allergensContains: ["milk"] },
  dryfruit: { name: "Dry Fruit Mix", detail: "30 g almonds, cashews, raisins", price: 35, image: IMG.dryfruit, veganOk: true, jainOk: true, allergensContains: ["almond", "cashew"] },
  chana: { name: "Roasted Chana", detail: "40 g pack", price: 15, image: IMG.chana, veganOk: true, jainOk: true },
};

const FIRST = ["Aditya", "Ananya", "Arjun", "Bhavna", "Chirag", "Devika", "Eshaan", "Farhan", "Garima", "Harsh", "Ishita", "Jatin", "Kritika", "Lakshya", "Manya", "Naman", "Ojas", "Pallavi", "Qasim", "Ritvik", "Sakshi", "Tanmay", "Utkarsh", "Vaishnavi", "Yash", "Zoya", "Akash", "Bhumika", "Dhruv", "Gauri", "Himanshu", "Isha", "Jiya", "Kabir", "Lavanya", "Mayank", "Nikita", "Piyush", "Riya", "Shubham"];
const LAST = ["Mishra", "Tiwari", "Yadav", "Pandey", "Dubey", "Shukla", "Srivastava", "Awasthi", "Chauhan", "Saxena", "Agarwal", "Dwivedi", "Tripathi", "Katiyar", "Bajpai", "Rathore", "Maurya", "Jaiswal", "Ansari", "Siddiqui", "Kaur", "Gupta", "Verma", "Tandon", "Dixit"];

const MON_SAT = [1, 2, 3, 4, 5, 6];
const MON_FRI = [1, 2, 3, 4, 5];
const DAILY = [0, 1, 2, 3, 4, 5, 6];

function weekdayMenu(dishes: string[], ids: (d: number) => string[]) {
  const out: Record<number, { dish: string; variantIds: string[] }> = {};
  for (let d = 0; d < 7; d++) out[d] = { dish: dishes[d], variantIds: ids(d) };
  return out;
}

function buildCatalog() {
  const providers: Record<string, Provider> = {};
  const variants: Record<string, Variant> = {};
  const addons: Record<string, Addon> = {};
  const menu: MenuTable = {};

  const addProvider = (p: Provider) => {
    providers[p.id] = p;
  };
  const addVariants = (list: Variant[]) => list.forEach((v) => (variants[v.id] = v));
  const addAddons = (providerId: string, keys: string[]) =>
    keys.forEach((k) => {
      const t = ADDON_TEMPLATES[k];
      const id = `a_${providerId.slice(2)}_${k}`;
      addons[id] = mkAddon({ ...t, id, providerId });
    });

  // 1. Annapurna Mess: veg-only kitchen with its own delivery staff
  addProvider({
    id: "p_annapurna",
    name: "Annapurna Mess",
    tagline: "Ghar jaisa khana, pure vegetarian kitchen",
    area: "Kalyanpur",
    kitchenType: "pure_veg",
    kitchenNote: "Vegetarian-only kitchen (declared by the mess). No egg or meat is cooked or stored here.",
    cuisine: "North Indian thali",
    fssaiNo: "SAMPLE-FSSAI-0001",
    fssaiStatus: "unverified",
    rating: 4.4,
    ratingCount: 312,
    ownDelivery: true,
    providerDeliveryFee: 5,
    dineIn: true,
    pickup: true,
    slots: ["lunch", "dinner"],
    basePrice: { lunch: 75, dinner: 75 },
    capacity: { lunch: 60, dinner: 50 },
    guestCapacity: { lunch: 6, dinner: 5 },
    tempAttestation: true,
    image: IMG.thali,
    openSince: "2017",
    subscribersApprox: 85,
    features: ["Own delivery staff", "Dine-in seating", "Jain thali on request"],
  });
  const annStd = (slot: Slot, id: string) =>
    mkVariant({
      id,
      providerId: "p_annapurna",
      slot,
      name: "Standard Thali",
      description: "Dal, seasonal sabzi, 4 roti, rice, raita, salad",
      image: IMG.thali,
      isStandard: true,
      containsDairy: true,
      allergensContains: ["gluten", "milk"],
      ingredients: ["dal", "seasonal vegetables", "wheat", "rice", "curd", "onion", "garlic", "ghee"],
    });
  addVariants([
    annStd("lunch", "v_ann_l_std"),
    mkVariant({ id: "v_ann_l_light", providerId: "p_annapurna", slot: "lunch", name: "Light Thali", description: "Dal, sabzi, 2 roti, salad. No dairy.", image: IMG.light, veganOk: true, allergensContains: ["gluten"], ingredients: ["dal", "seasonal vegetables", "wheat", "onion", "garlic"] }),
    mkVariant({ id: "v_ann_l_paneer", providerId: "p_annapurna", slot: "lunch", name: "Paneer Special Thali", description: "Shahi paneer, dal, 4 roti, jeera rice, raita", image: IMG.paneer, premium: 25, containsDairy: true, allergensContains: ["gluten", "milk", "cashew"], allergensMay: ["almond"], ingredients: ["paneer", "cashew", "tomato", "cream", "dal", "wheat", "rice", "curd"], minQty: 6 }),
    mkVariant({ id: "v_ann_l_jain", providerId: "p_annapurna", slot: "lunch", name: "Jain Thali", description: "No onion, garlic or root vegetables", image: IMG.jain, jainOk: true, containsDairy: true, allergensContains: ["gluten", "milk"], ingredients: ["dal", "lauki", "wheat", "rice", "curd", "ghee"], minQty: 4 }),
    annStd("dinner", "v_ann_d_std"),
    mkVariant({ id: "v_ann_d_light", providerId: "p_annapurna", slot: "dinner", name: "Light Thali", description: "Dal, sabzi, 2 roti, salad. No dairy.", image: IMG.light, veganOk: true, allergensContains: ["gluten"], ingredients: ["dal", "seasonal vegetables", "wheat", "onion", "garlic"] }),
    mkVariant({ id: "v_ann_d_rajma", providerId: "p_annapurna", slot: "dinner", name: "Rajma Chawal Bowl", description: "Rajma, steamed rice, salad", image: IMG.rajma, veganOk: true, ingredients: ["rajma", "rice", "onion", "garlic", "tomato"], minQty: 5 }),
    mkVariant({ id: "v_ann_d_jain", providerId: "p_annapurna", slot: "dinner", name: "Jain Thali", description: "No onion, garlic or root vegetables", image: IMG.jain, jainOk: true, containsDairy: true, allergensContains: ["gluten", "milk"], ingredients: ["dal", "lauki", "wheat", "rice", "curd", "ghee"], minQty: 4 }),
  ]);
  addAddons("p_annapurna", ["banana", "fruit", "curd", "milk", "sprouts", "paneer", "chana"]);
  const annLunch = ["Sunday Special: Kadai Paneer, Dal Fry, Jeera Rice, Kheer", "Dal Tadka, Aloo Gobi, Jeera Rice", "Rajma, Bhindi Fry, Steamed Rice", "Kadhi Pakoda, Jeera Aloo, Rice", "Chana Dal, Lauki Sabzi, Rice", "Dal Makhani, Mix Veg, Pulao", "Chole, Paneer Bhurji, Rice"];
  const annDinner = ["Veg Pulao, Raita, Dal Fry", "Dal Fry, Gobi Matar, Roti", "Arhar Dal, Baingan Bharta, Roti", "Malai Kofta, Dal, Roti", "Matar Paneer, Dal Tadka, Roti", "Kadhi Chawal, Aloo Jeera", "Palak Paneer, Dal, Roti"];
  menu.p_annapurna = {
    lunch: weekdayMenu(annLunch, (d) => ["v_ann_l_std", "v_ann_l_light", ...([0, 1, 3, 5].includes(d) ? ["v_ann_l_paneer"] : []), "v_ann_l_jain"]),
    dinner: weekdayMenu(annDinner, () => ["v_ann_d_std", "v_ann_d_light", "v_ann_d_rajma", "v_ann_d_jain"]),
  };

  // 2. Shree Ram Tiffin: veg-only tiffin, no delivery staff, no dine-in
  addProvider({
    id: "p_shreeram",
    name: "Shree Ram Tiffin Service",
    tagline: "Home-style tiffin, packed fresh every day",
    area: "Kalyanpur Phase 2",
    kitchenType: "pure_veg",
    kitchenNote: "Vegetarian-only kitchen (declared by the mess).",
    cuisine: "Home-style tiffin",
    fssaiNo: "SAMPLE-FSSAI-0002",
    fssaiStatus: "unverified",
    rating: 4.2,
    ratingCount: 148,
    ownDelivery: false,
    providerDeliveryFee: 0,
    dineIn: false,
    pickup: true,
    slots: ["lunch", "dinner"],
    basePrice: { lunch: 70, dinner: 70 },
    capacity: { lunch: 40, dinner: 40 },
    guestCapacity: { lunch: 4, dinner: 4 },
    tempAttestation: false,
    image: IMG.light,
    openSince: "2020",
    subscribersApprox: 40,
    features: ["Pickup at the kitchen", "No delivery staff yet"],
  });
  const srStd = (slot: Slot, id: string) =>
    mkVariant({ id, providerId: "p_shreeram", slot, name: "Tiffin Thali", description: "Dal, sabzi, 3 roti, rice, pickle", image: IMG.light, isStandard: true, containsDairy: true, allergensContains: ["gluten", "milk"], ingredients: ["dal", "seasonal vegetables", "wheat", "rice", "ghee", "onion", "garlic"] });
  addVariants([
    srStd("lunch", "v_sr_l_std"),
    mkVariant({ id: "v_sr_l_mini", providerId: "p_shreeram", slot: "lunch", name: "Mini Tiffin", description: "Dal, sabzi, 2 roti", image: IMG.light, veganOk: true, allergensContains: ["gluten"], ingredients: ["dal", "seasonal vegetables", "wheat", "onion", "garlic"] }),
    mkVariant({ id: "v_sr_l_special", providerId: "p_shreeram", slot: "lunch", name: "Special Tiffin", description: "Paneer sabzi, dal, 3 roti, rice, sweet", image: IMG.paneer, premium: 20, containsDairy: true, allergensContains: ["gluten", "milk"], ingredients: ["paneer", "dal", "wheat", "rice", "milk"], minQty: 5 }),
    srStd("dinner", "v_sr_d_std"),
    mkVariant({ id: "v_sr_d_mini", providerId: "p_shreeram", slot: "dinner", name: "Mini Tiffin", description: "Dal, sabzi, 2 roti", image: IMG.light, veganOk: true, allergensContains: ["gluten"], ingredients: ["dal", "seasonal vegetables", "wheat", "onion", "garlic"] }),
  ]);
  addAddons("p_shreeram", ["banana", "curd", "chana"]);
  const srDishes = ["Rajma, Aloo Jeera", "Dal, Aloo Gobi", "Chole, Jeera Rice", "Kadhi, Sabzi", "Dal Fry, Mix Veg", "Arhar Dal, Lauki", "Matar Paneer, Dal"];
  menu.p_shreeram = {
    lunch: weekdayMenu(srDishes, (d) => ["v_sr_l_std", "v_sr_l_mini", ...([3, 5, 0].includes(d) ? ["v_sr_l_special"] : [])]),
    dinner: weekdayMenu(srDishes, () => ["v_sr_d_std", "v_sr_d_mini"]),
  };

  // 3. Kalyanpur Spice House: mixed kitchen, own delivery
  addProvider({
    id: "p_spice",
    name: "Kalyanpur Spice House",
    tagline: "Veg and non-veg thalis, cooked fresh",
    area: "Vikas Nagar",
    kitchenType: "mixed",
    kitchenNote: "Mixed kitchen: vegetarian, egg and non-vegetarian dishes are cooked in the same kitchen. Veg meals are packed separately but cross-contact can occur.",
    cuisine: "Veg and non-veg thali",
    fssaiNo: "SAMPLE-FSSAI-0003",
    fssaiStatus: "unverified",
    rating: 4.1,
    ratingCount: 205,
    ownDelivery: true,
    providerDeliveryFee: 8,
    dineIn: true,
    pickup: true,
    slots: ["lunch", "dinner"],
    basePrice: { lunch: 90, dinner: 95 },
    capacity: { lunch: 50, dinner: 50 },
    guestCapacity: { lunch: 5, dinner: 5 },
    tempAttestation: true,
    image: IMG.chicken,
    openSince: "2018",
    subscribersApprox: 60,
    features: ["Own delivery staff", "Non-veg options", "Mixed kitchen disclosure"],
  });
  const spiceVariants = (slot: Slot, p: string) => [
    mkVariant({ id: `v_sp_${p}_veg`, providerId: "p_spice", slot, name: "Veg Thali", description: "Dal, paneer or sabzi, 4 roti, rice, salad", image: IMG.thali, isStandard: true, containsDairy: true, allergensContains: ["gluten", "milk"], allergensMay: ["egg", "fish"], ingredients: ["dal", "paneer", "wheat", "rice", "onion", "garlic", "ghee"] }),
    mkVariant({ id: `v_sp_${p}_egg`, providerId: "p_spice", slot, name: "Egg Curry Thali", description: "Egg curry, dal, 3 roti, rice", image: IMG.egg, containsEgg: true, allergensContains: ["gluten", "egg"], ingredients: ["egg", "tomato", "wheat", "rice", "dal", "onion", "garlic"] }),
    mkVariant({ id: `v_sp_${p}_chicken`, providerId: "p_spice", slot, name: "Chicken Curry Thali", description: "Chicken curry, dal, 3 roti, rice", image: IMG.chicken, isStandard: true, containsMeat: true, allergensContains: ["gluten"], allergensMay: ["egg"], ingredients: ["chicken", "tomato", "wheat", "rice", "dal", "onion", "garlic"] }),
    mkVariant({ id: `v_sp_${p}_mutton`, providerId: "p_spice", slot, name: "Mutton Rogan Josh Special", description: "Mutton rogan josh, jeera rice, 2 roti", image: IMG.mutton, premium: 40, containsMeat: true, allergensContains: ["gluten"], ingredients: ["mutton", "yogurt", "wheat", "rice", "onion", "garlic"], minQty: 5 }),
  ];
  addVariants([...spiceVariants("lunch", "l"), ...spiceVariants("dinner", "d")]);
  addAddons("p_spice", ["banana", "eggs", "milk", "curd", "chana"]);
  const spDishes = ["Sunday Biryani Special", "Dal Fry, Aloo Gobi", "Chicken Curry, Dal", "Egg Curry, Mix Veg", "Dal Makhani, Paneer", "Chicken Masala, Rice", "Chole, Egg Bhurji"];
  menu.p_spice = {
    lunch: weekdayMenu(spDishes, () => ["v_sp_l_veg", "v_sp_l_egg", "v_sp_l_chicken", "v_sp_l_mutton"]),
    dinner: weekdayMenu(spDishes, () => ["v_sp_d_veg", "v_sp_d_egg", "v_sp_d_chicken", "v_sp_d_mutton"]),
  };

  // 4. Maa Ki Rasoi: small home kitchen, dine-in and pickup
  addProvider({
    id: "p_maa",
    name: "Maa Ki Rasoi",
    tagline: "A small home kitchen run by Sunita ji",
    area: "Kalyanpur",
    kitchenType: "pure_veg",
    kitchenNote: "Vegetarian-only home kitchen (declared by the kitchen).",
    cuisine: "Home-style veg",
    fssaiNo: "SAMPLE-FSSAI-0004",
    fssaiStatus: "unverified",
    rating: 4.6,
    ratingCount: 96,
    ownDelivery: false,
    providerDeliveryFee: 0,
    dineIn: true,
    pickup: true,
    slots: ["lunch", "dinner"],
    basePrice: { lunch: 75, dinner: 75 },
    capacity: { lunch: 25, dinner: 25 },
    guestCapacity: { lunch: 3, dinner: 3 },
    tempAttestation: false,
    image: IMG.khichdi,
    openSince: "2021",
    subscribersApprox: 22,
    features: ["Dine-in for 12", "Jain options", "Small batches"],
  });
  const maaVariants = (slot: Slot, p: string) => [
    mkVariant({ id: `v_maa_${p}_std`, providerId: "p_maa", slot, name: "Ghar Ka Thali", description: "Dal, sabzi, 3 roti, rice, salad", image: IMG.light, isStandard: true, containsDairy: true, allergensContains: ["gluten", "milk"], ingredients: ["dal", "seasonal vegetables", "wheat", "rice", "ghee", "onion", "garlic"] }),
    mkVariant({ id: `v_maa_${p}_jain`, providerId: "p_maa", slot, name: "Jain Thali", description: "No onion, garlic or root vegetables", image: IMG.jain, jainOk: true, containsDairy: true, allergensContains: ["gluten", "milk"], ingredients: ["dal", "lauki", "wheat", "rice", "ghee"], minQty: 3 }),
    mkVariant({ id: `v_maa_${p}_khichdi`, providerId: "p_maa", slot, name: "Dal Khichdi Comfort", description: "Moong dal khichdi, papad, pickle", image: IMG.khichdi, containsDairy: true, allergensContains: ["milk"], ingredients: ["moong dal", "rice", "ghee", "ginger"] }),
  ];
  addVariants([...maaVariants("lunch", "l"), ...maaVariants("dinner", "d")]);
  addAddons("p_maa", ["banana", "fruit", "chana"]);
  const maaDishes = ["Sunday Kadhi Chawal", "Dal, Bhindi", "Rajma, Aloo", "Chana Dal, Lauki", "Dal Tadka, Aloo Gobi", "Matar Paneer", "Kadhi, Jeera Aloo"];
  menu.p_maa = {
    lunch: weekdayMenu(maaDishes, () => ["v_maa_l_std", "v_maa_l_jain", "v_maa_l_khichdi"]),
    dinner: weekdayMenu(maaDishes, () => ["v_maa_d_std", "v_maa_d_jain", "v_maa_d_khichdi"]),
  };

  // 5. Green Bowl Kitchen: healthy home kitchen, vegan and Jain options, breakfast and lunch
  addProvider({
    id: "p_green",
    name: "Green Bowl Kitchen",
    tagline: "Millets, sprouts and light home cooking",
    area: "Kalyanpur",
    kitchenType: "pure_veg",
    kitchenNote: "Vegetarian-only kitchen with clearly labelled vegan and Jain options.",
    cuisine: "Healthy home-style",
    fssaiNo: "SAMPLE-FSSAI-0005",
    fssaiStatus: "unverified",
    rating: 4.5,
    ratingCount: 74,
    ownDelivery: true,
    providerDeliveryFee: 5,
    dineIn: false,
    pickup: true,
    slots: ["breakfast", "lunch"],
    basePrice: { breakfast: 45, lunch: 80 },
    capacity: { breakfast: 30, lunch: 30 },
    guestCapacity: { breakfast: 3, lunch: 3 },
    tempAttestation: true,
    image: IMG.millet,
    openSince: "2022",
    subscribersApprox: 30,
    features: ["Vegan options", "Jain options", "Own delivery"],
  });
  addVariants([
    mkVariant({ id: "v_gb_b_poha", providerId: "p_green", slot: "breakfast", name: "Poha with Fruit", description: "Poha, peanuts, lemon, seasonal fruit", image: IMG.poha, isStandard: true, veganOk: true, allergensContains: ["peanut"], ingredients: ["poha", "peanut", "onion", "curry leaves", "lemon"] }),
    mkVariant({ id: "v_gb_b_oats", providerId: "p_green", slot: "breakfast", name: "Oats Upma Bowl", description: "Oats, vegetables, cashew", image: IMG.oats, veganOk: true, allergensContains: ["gluten", "cashew"], ingredients: ["oats", "vegetables", "cashew", "mustard", "onion"] }),
    mkVariant({ id: "v_gb_b_idli", providerId: "p_green", slot: "breakfast", name: "Idli Sambar", description: "4 idli, sambar, coconut chutney", image: IMG.idli, veganOk: true, jainOk: false, allergensContains: [], ingredients: ["rice", "urad dal", "sambar", "coconut", "onion"] }),
    mkVariant({ id: "v_gb_l_millet", providerId: "p_green", slot: "lunch", name: "Millet Bowl", description: "Jowar roti, dal, sabzi, salad", image: IMG.millet, isStandard: true, veganOk: true, allergensMay: ["sesame"], ingredients: ["jowar", "dal", "seasonal vegetables", "onion", "garlic"] }),
    mkVariant({ id: "v_gb_l_paneer", providerId: "p_green", slot: "lunch", name: "Paneer Power Bowl", description: "Paneer, quinoa, grilled veg", image: IMG.paneer, premium: 25, containsDairy: true, allergensContains: ["milk"], ingredients: ["paneer", "quinoa", "vegetables", "olive oil"], minQty: 4 }),
    mkVariant({ id: "v_gb_l_jain", providerId: "p_green", slot: "lunch", name: "Jain Sprout Bowl", description: "Sprouts, lauki sabzi, jowar roti", image: IMG.sprouts, jainOk: true, veganOk: true, ingredients: ["moong sprouts", "lauki", "jowar", "lemon"], minQty: 3 }),
  ]);
  addAddons("p_green", ["banana", "fruit", "sprouts", "dryfruit", "chana", "milk"]);
  const gbB = ["Sunday Poha Special", "Poha", "Oats Upma", "Idli Sambar", "Poha", "Oats Upma", "Idli Sambar"];
  const gbL = ["Millet Pulao, Dal", "Jowar Roti, Dal, Bhindi", "Ragi Roti, Rajma", "Millet Khichdi, Kadhi", "Jowar Roti, Lauki", "Bajra Roti, Dal", "Vegetable Pulao, Raita"];
  menu.p_green = {
    breakfast: weekdayMenu(gbB, () => ["v_gb_b_poha", "v_gb_b_oats", "v_gb_b_idli"]),
    lunch: weekdayMenu(gbL, () => ["v_gb_l_millet", "v_gb_l_paneer", "v_gb_l_jain"]),
  };

  return { providers, variants, addons, menu };
}

function pickDiet(rnd: () => number, allowPureVeg: boolean, allowVeg: boolean): DietType {
  const r = rnd();
  if (!allowVeg) return r < 0.5 ? "non_veg" : "eggetarian";
  if (r < 0.4) return allowPureVeg ? "pure_veg" : "veg_dairy";
  if (r < 0.7) return "veg_dairy";
  if (r < 0.78) return "eggetarian";
  if (r < 0.96) return "non_veg";
  return "veg_dairy";
}

export function createSeedState(): AppState {
  const cfg = cloneConfig(DEFAULT_CONFIG);
  const cat = buildCatalog();
  const d: AppState = {
    version: 1,
    clock: DEMO_CLOCK,
    seq: 0,
    config: cfg,
    students: {},
    providers: cat.providers,
    variants: cat.variants,
    addonCatalog: cat.addons,
    menu: cat.menu,
    clusters: {
      cl_gate: {
        id: "cl_gate",
        name: "Kalyanpur Gate PG Belt",
        area: "Kalyanpur",
        dropPoints: [
          { id: "dp_sai", name: "Sai Residency PG gate" },
          { id: "dp_shanti", name: "Shanti Niwas Boys PG" },
        ],
      },
      cl_ph2: {
        id: "cl_ph2",
        name: "Kalyanpur Phase-2 Lanes",
        area: "Kalyanpur Phase 2",
        dropPoints: [
          { id: "dp_ph2a", name: "Lane 2 PG corner" },
          { id: "dp_ph2b", name: "Lane 4 chai stall (collection)" },
        ],
      },
      cl_vikas: {
        id: "cl_vikas",
        name: "Vikas Nagar Hostel Row",
        area: "Vikas Nagar",
        dropPoints: [
          { id: "dp_vik1", name: "Vikas Hostel Block A" },
          { id: "dp_vik2", name: "Vikas Hostel Block B" },
        ],
      },
    },
    offers: {
      of_ann_lunch: { id: "of_ann_lunch", clusterId: "cl_gate", providerId: "p_annapurna", slot: "lunch", status: "live", preRegistered: 0 },
      of_sr_dinner: { id: "of_sr_dinner", clusterId: "cl_ph2", providerId: "p_shreeram", slot: "dinner", status: "waitlist", preRegistered: 9, note: "Waitlist: delivery goes live at the activation threshold." },
      of_sp_lunch: { id: "of_sp_lunch", clusterId: "cl_vikas", providerId: "p_spice", slot: "lunch", status: "live", preRegistered: 0 },
    },
    passes: {},
    meals: {},
    addons: {},
    holds: {},
    substitutions: {},
    guestOrders: {},
    shares: {},
    groups: {},
    ledger: [],
    settlements: [],
    feeCharges: [],
    refunds: [],
    coupons: [],
    history: [],
    events: [],
    mcpCalls: [],
    idem: {},
    activeStudentId: AARAV,
    activeProviderId: "p_annapurna",
  };

  const rnd = mulberry32(2026);
  const today = dateOf(d.clock);

  // ---- students ----
  const mkStudent = (id: string, name: string, cluster: string, dp: string, diet: DietType, extra: Partial<Student> = {}) => {
    d.students[id] = {
      id,
      name,
      phone: `+91 90000 ${String(10000 + Object.keys(d.students).length * 7).slice(-5)}`,
      college: "CSJMU Kanpur (sample)",
      dietType: diet,
      allergens: [],
      exclusions: [],
      strictAllergens: false,
      standingConsent: false,
      dropPointId: dp,
      clusterId: cluster,
      verified: true,
      guestBudget: 0,
      goodwillRestoreDates: [],
      ...extra,
    };
  };
  mkStudent(AARAV, "Aarav Singh", "cl_gate", "dp_sai", "veg_dairy", { guestBudget: 400 });
  mkStudent("s_rohan", "Rohan Verma", "cl_gate", "dp_sai", "veg_dairy");
  mkStudent(MEERA, "Meera Jain", "cl_gate", "dp_shanti", "vegan", { allergens: ["peanut"], strictAllergens: true });
  mkStudent(KARAN, "Karan Malhotra", "cl_gate", "dp_sai", "veg_dairy");
  const students: string[] = [];
  const clusterOf = (i: number) => (i < 24 ? "cl_gate" : i < 40 ? "cl_vikas" : "cl_ph2");
  const dpOf = (c: string, i: number) => d.clusters[c].dropPoints[i % 2].id;
  for (let i = 0; i < 66; i++) {
    const c = clusterOf(i);
    const mixedOk = c === "cl_vikas";
    const diet = pickDiet(rnd, !mixedOk, mixedOk);
    const id = `s_${String(i + 1).padStart(2, "0")}`;
    mkStudent(id, `${FIRST[i % FIRST.length]} ${LAST[(i * 7 + 3) % LAST.length]}`, c, dpOf(c, i), diet);
    students.push(id);
  }
  // A couple of dietary special cases among the sample students.
  d.students[students[3]].dietType = "jain";
  d.students[students[5]].dietType = "vegan";

  // ---- passes ----
  const planSizes = [20, 26, 30, 26, 20, 26];
  const sizeIdx = (n: number) => planSizes[n % planSizes.length];
  const startFor = (size: number, validity: number, minLeft: number, elapsed: number): DateStr => {
    const e = Math.min(elapsed, validity - minLeft);
    return addDays(today, -Math.max(3, e));
  };

  function seedPass(opts: {
    studentId: string;
    providerId: string;
    slot: Slot;
    size: number;
    mode: Mode;
    pattern: number[];
    offerId?: string;
    source?: "provider_brought" | "swiggy_acquired";
    isFirstPlan?: boolean;
    startDate?: DateStr;
    purchasedAt?: string;
    recurring?: string[];
    prior?: number;
    variantId?: string;
  }): Pass {
    const ladder = providerLadder(d, opts.providerId, opts.slot);
    const tier = ladder.find((t) => t.size === opts.size)!;
    const elapsed = Math.floor(rnd() * 14) + 4;
    const start = opts.startDate ?? startFor(tier.size, tier.validityDays, 10, elapsed);
    const spw = opts.pattern.length / 7;
    const elapsedDays = dayDiff(start, today);
    const prior = opts.prior ?? Math.max(0, Math.min(tier.size - 10, Math.round(elapsedDays * spw * 0.88)));
    const student = d.students[opts.studentId];
    const provider = d.providers[opts.providerId];
    const variantId =
      opts.variantId ??
      (() => {
        const vs = Object.values(d.variants).filter((v) => v.providerId === provider.id && v.slot === opts.slot);
        const std = vs.filter((v) => v.isStandard);
        const compat = (v: Variant) => {
          const dt = student.dietType;
          if (dt === "jain") return v.jainOk;
          if (dt === "vegan") return v.veganOk;
          if (dt === "non_veg") return true;
          if (dt === "eggetarian") return !v.containsMeat;
          return !v.containsMeat && !v.containsEgg;
        };
        return (std.find(compat) ?? vs.find(compat) ?? vs[0]).id;
      })();
    const groupId = nextId(d, "gp");
    const pass: Pass = {
      id: nextId(d, "ps"),
      studentId: opts.studentId,
      providerId: opts.providerId,
      slot: opts.slot,
      startDate: start,
      endDate: addDays(start, tier.validityDays - 1),
      status: "active",
      lots: [{ id: nextId(d, "lt"), size: tier.size, unitPrice: tier.unitPrice, paid: tier.size * tier.unitPrice, validityDays: tier.validityDays, ladder, purchasedAt: `${start}T10:00`, groupId }],
      defaultMode: opts.mode,
      defaultVariantId: variantId,
      weeklyPattern: opts.pattern,
      source: opts.source ?? (rnd() < 0.6 ? "provider_brought" : "swiggy_acquired"),
      offerId: opts.offerId,
      deliveryFeeLocked: cfg.deliveryFee,
      providerDeliveryFeeLocked: provider.providerDeliveryFee,
      priorRedeemed: prior,
      recurringAddonIds: opts.recurring ?? [],
      faultCount: 0,
      firstPlanFeeAccrued: 0,
      isFirstPlan: opts.isFirstPlan ?? false,
      purchasedAt: opts.purchasedAt ?? `${start}T10:00`,
      graceUsed: false,
      extensionDays: 0,
    };
    d.passes[pass.id] = pass;
    d.groups[groupId] = { id: groupId, studentId: pass.studentId, passIds: [pass.id], lines: [{ passId: pass.id, providerId: pass.providerId, slot: pass.slot, amount: pass.lots[0].paid }], total: pass.lots[0].paid, paidAt: pass.purchasedAt, paymentRef: `SIM-${groupId}`, status: "paid" };
    return pass;
  }

  // Aarav: lunch (Annapurna, community delivery, first plan, Swiggy-acquired) and dinner (Maa Ki Rasoi, dine-in, provider-brought)
  const aaravLunch = seedPass({
    studentId: AARAV,
    providerId: "p_annapurna",
    slot: "lunch",
    size: 26,
    mode: "swiggy_delivery",
    pattern: MON_SAT,
    offerId: "of_ann_lunch",
    source: "swiggy_acquired",
    isFirstPlan: true,
    startDate: "2026-12-15",
    purchasedAt: "2026-12-14T20:00",
    recurring: ["a_annapurna_banana"],
    prior: 0,
    variantId: "v_ann_l_std",
  });
  const aaravDinner = seedPass({
    studentId: AARAV,
    providerId: "p_maa",
    slot: "dinner",
    size: 20,
    mode: "dine_in",
    pattern: MON_FRI,
    source: "provider_brought",
    isFirstPlan: false,
    startDate: "2026-12-17",
    purchasedAt: "2026-12-16T21:00",
    prior: 0,
    variantId: "v_maa_d_std",
  });

  // Background passes (sample data)
  const kalyan = students.slice(0, 24);
  const vikas = students.slice(24, 40);
  const ph2 = students.slice(40);
  let n = 0;
  // Annapurna lunch, community delivery: 13 more subscribers so the live cluster sits exactly at the 14 threshold.
  const gateLunch = ["s_rohan", ...kalyan.filter((s) => s !== students[3]).slice(0, 11), students[3]];
  for (const sid of gateLunch.slice(0, 13)) {
    const recurring = n % 4 === 0 ? ["a_annapurna_banana"] : n % 5 === 0 ? ["a_annapurna_curd"] : [];
    seedPass({ studentId: sid, providerId: "p_annapurna", slot: "lunch", size: sizeIdx(n), mode: "swiggy_delivery", pattern: n % 3 === 0 ? MON_FRI : MON_SAT, offerId: "of_ann_lunch", recurring });
    n++;
  }
  // Annapurna lunch, other modes
  const annOther = kalyan.slice(11, 24);
  annOther.forEach((sid, i) => {
    if (d.students[sid].dietType === "vegan" && i % 2) return;
    seedPass({ studentId: sid, providerId: "p_annapurna", slot: "lunch", size: sizeIdx(i), mode: i % 2 ? "provider_delivery" : "dine_in", pattern: MON_SAT });
  });
  // Annapurna dinner
  kalyan.slice(0, 12).forEach((sid, i) => {
    if (sid === students[3] || d.students[sid].dietType === "jain") {
      seedPass({ studentId: sid, providerId: "p_annapurna", slot: "dinner", size: 20, mode: "dine_in", pattern: MON_FRI, variantId: "v_ann_d_jain" });
      return;
    }
    seedPass({ studentId: sid, providerId: "p_annapurna", slot: "dinner", size: sizeIdx(i + 2), mode: i % 3 ? "provider_delivery" : "dine_in", pattern: i % 2 ? MON_SAT : MON_FRI });
  });
  // Spice House lunch: cluster in Watch (11 committed against 14)
  vikas.slice(0, 11).forEach((sid, i) => {
    seedPass({ studentId: sid, providerId: "p_spice", slot: "lunch", size: sizeIdx(i), mode: "swiggy_delivery", pattern: MON_SAT, offerId: "of_sp_lunch" });
  });
  vikas.slice(11).forEach((sid, i) => seedPass({ studentId: sid, providerId: "p_spice", slot: "dinner", size: 20, mode: i % 2 ? "provider_delivery" : "dine_in", pattern: MON_FRI }));
  // Shree Ram dinner: pickup only while the delivery waitlist fills
  ph2.slice(0, 7).forEach((sid, i) => seedPass({ studentId: sid, providerId: "p_shreeram", slot: "dinner", size: sizeIdx(i), mode: "pickup", pattern: MON_SAT }));
  ph2.slice(7, 12).forEach((sid, i) => seedPass({ studentId: sid, providerId: "p_shreeram", slot: "lunch", size: sizeIdx(i), mode: "pickup", pattern: MON_FRI }));
  // Maa Ki Rasoi dinner (dine-in)
  kalyan.slice(2, 8).forEach((sid, i) => {
    if (d.students[sid].dietType === "vegan") return;
    seedPass({ studentId: sid, providerId: "p_maa", slot: "dinner", size: 20, mode: "dine_in", pattern: MON_FRI, source: "provider_brought", variantId: d.students[sid].dietType === "jain" ? "v_maa_d_jain" : undefined });
    void i;
  });
  // Green Bowl breakfast and lunch
  [...kalyan.slice(14, 21), ...ph2.slice(12, 16)].forEach((sid, i) => {
    seedPass({ studentId: sid, providerId: "p_green", slot: "breakfast", size: 26, mode: i % 2 ? "provider_delivery" : "pickup", pattern: MON_SAT });
  });
  [...kalyan.slice(14, 18)].forEach((sid, i) => {
    seedPass({ studentId: sid, providerId: "p_green", slot: "lunch", size: 20, mode: i % 2 ? "provider_delivery" : "pickup", pattern: MON_FRI });
  });

  // ---- history: Aarav's redeemed meals and today's meals ----
  const closedSlot = (slot: Slot) => {
    const w = windowFor(cfg, today, slot);
    return d.clock >= w.windowEnd;
  };
  const mealAt = (pass: Pass, date: DateStr, redeem: boolean, variantId?: string) => {
    const student = d.students[pass.studentId];
    const v = variantId ?? pass.defaultVariantId;
    const menuDay = d.menu[pass.providerId]?.[pass.slot]?.[dow(date)];
    const variant = menuDay && menuDay.variantIds.includes(v) ? v : menuDay?.variantIds[0] ?? v;
    const meal = makeMeal(d, pass, date, variant);
    for (const aid of pass.recurringAddonIds) instantiateAddonDraft(d, meal, aid, true);
    lockMeal(d, meal);
    void student;
    if (redeem) {
      const w = windowFor(cfg, date, pass.slot);
      redeemMealDraft(d, meal, "OTP", w.deliverBy);
    }
    return meal;
  };
  for (const date of ["2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-21", "2026-12-22"]) mealAt(aaravLunch, date, true);
  for (const date of ["2026-12-17", "2026-12-18", "2026-12-21"]) mealAt(aaravDinner, date, true);
  // Today's dinner (dine-in) is being prepared right now.
  {
    const m = mealAt(aaravDinner, "2026-12-22", false);
    m.status = "preparing";
  }

  // Today's meals for every other active pass whose pattern includes today.
  for (const pass of Object.values(d.passes)) {
    if (pass.id === aaravLunch.id || pass.id === aaravDinner.id) continue;
    if (!pass.weeklyPattern.includes(dow(today)) || pass.startDate > today) continue;
    const done = closedSlot(pass.slot);
    const meal = mealAt(pass, today, done);
    if (!done) meal.status = "preparing";
  }
  // Future planned meals within the horizon, then derive Planned / Forecast from the clock.
  ensureHorizon(d);
  processClock(d);
  evaluateOffers(d);

  // Sample settlement history for the previous seven days (clearly labelled sample data in the UI).
  for (const p of Object.values(d.providers)) {
    const subs = Object.values(d.passes).filter((x) => x.providerId === p.id).length;
    for (let i = 7; i >= 1; i--) {
      const date = addDays(today, -i);
      if (dow(date) === 0) continue;
      const meals = Math.max(3, Math.round(subs * (0.78 + rnd() * 0.14)));
      const gross = meals * (p.basePrice[p.slots[0]] ?? 75);
      const fee = gross * cfg.techFeePct;
      d.history.push({ providerId: p.id, date, meals, gross, fee, net: gross - fee });
    }
  }

  d.events = [];
  d.seq = d.seq + 1;
  return d;
}
