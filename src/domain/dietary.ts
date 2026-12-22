import type { Addon, DietType, Provider, Student, Variant } from "./types";

export const DIET_LABEL: Record<DietType, string> = {
  pure_veg: "Pure vegetarian",
  veg_dairy: "Vegetarian with dairy",
  eggetarian: "Eggetarian",
  non_veg: "Non-vegetarian",
  vegan: "Vegan",
  jain: "Jain",
};

export const DIET_NOTE: Record<DietType, string> = {
  pure_veg: "Only kitchens that are declared vegetarian-only.",
  veg_dairy: "No meat or egg. Dairy is fine. Mixed kitchens are shown with a disclosure.",
  eggetarian: "No meat. Egg is fine.",
  non_veg: "Everything.",
  vegan: "No meat, egg, dairy or honey.",
  jain: "No meat, egg, root vegetables, onion or garlic.",
};

export interface FoodTraits {
  containsMeat: boolean;
  containsEgg: boolean;
  containsDairy: boolean;
  veganOk: boolean;
  jainOk: boolean;
  allergensContains: string[];
  allergensMay: string[];
  ingredients?: string[];
}

export interface Compatibility {
  ok: boolean;
  reasons: string[];
}

const lc = (xs: string[]) => xs.map((x) => x.toLowerCase().trim());

/**
 * Strict dietary compatibility. This is the single gate used for variants, add-ons,
 * substitutions and Share My Meal. It never "guesses" and it never relaxes.
 */
export function checkCompatibility(
  student: Pick<Student, "dietType" | "allergens" | "exclusions" | "strictAllergens">,
  food: FoodTraits,
  provider?: Pick<Provider, "kitchenType">,
): Compatibility {
  const reasons: string[] = [];
  switch (student.dietType) {
    case "pure_veg":
      if (food.containsMeat || food.containsEgg) reasons.push("Contains meat or egg.");
      if (provider && provider.kitchenType !== "pure_veg") reasons.push("Kitchen is not vegetarian-only.");
      break;
    case "veg_dairy":
      if (food.containsMeat || food.containsEgg) reasons.push("Contains meat or egg.");
      break;
    case "eggetarian":
      if (food.containsMeat) reasons.push("Contains meat.");
      break;
    case "non_veg":
      break;
    case "vegan":
      if (!food.veganOk) reasons.push("Not vegan.");
      break;
    case "jain":
      if (!food.jainOk) reasons.push("Not Jain-compatible.");
      break;
  }
  const allergens = lc(student.allergens);
  const contains = lc(food.allergensContains);
  const may = lc(food.allergensMay);
  for (const a of allergens) {
    if (contains.includes(a)) reasons.push(`Contains ${a}.`);
    else if (student.strictAllergens && may.includes(a)) reasons.push(`May contain ${a} (strict mode).`);
  }
  if (food.ingredients) {
    const ing = lc(food.ingredients);
    for (const ex of lc(student.exclusions)) {
      if (ing.some((i) => i.includes(ex))) reasons.push(`Contains excluded ingredient: ${ex}.`);
    }
  }
  return { ok: reasons.length === 0, reasons };
}

export const variantTraits = (v: Variant): FoodTraits => v;
export const addonTraits = (a: Addon): FoodTraits => ({ ...a, ingredients: [a.name] });

export function foodDiet(food: FoodTraits): "veg" | "egg" | "non_veg" {
  if (food.containsMeat) return "non_veg";
  if (food.containsEgg) return "egg";
  return "veg";
}

/** A substitution is "material" if the dish changes or the ingredient / allergen list differs. */
export function isMaterialSubstitution(from: Variant, to: Variant): boolean {
  if (from.id === to.id) return false;
  const ingA = [...from.ingredients].sort().join("|");
  const ingB = [...to.ingredients].sort().join("|");
  const allergensA = [...from.allergensContains, ...from.allergensMay].sort().join("|");
  const allergensB = [...to.allergensContains, ...to.allergensMay].sort().join("|");
  return ingA !== ingB || allergensA !== allergensB || from.premium !== to.premium;
}

export const ALLERGEN_DISCLAIMER =
  "Allergen information is disclosed by the kitchen. MealPass does not guarantee allergen-free preparation. Cross-contact can occur in shared kitchens.";
