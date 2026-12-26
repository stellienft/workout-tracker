// Weekly shopping list derived from the member's GLP-1-friendly 1,800 kcal /
// ~180 g protein meal plan (the 7-day rotation seeded into meal_entries and
// auto-filled weekly). Quantities are the whole-week total, rounded to
// practical pack sizes. If the plan changes, update this list to match.

export interface ShopItem {
  name: string;
  qty: string;
  note?: string;
}

export interface ShopCategory {
  title: string;
  emoji: string;
  items: ShopItem[];
}

export const MEAL_PLAN_SHOPPING: ShopCategory[] = [
  {
    title: "Protein & seafood",
    emoji: "🥩",
    items: [
      { name: "Chicken breast", qty: "≈ 800 g", note: "lunches + a dinner" },
      { name: "Salmon fillets", qty: "2 (≈ 300 g)" },
      { name: "White fish fillets", qty: "2 (≈ 350 g)" },
      { name: "Kangaroo or lean beef (stir-fry)", qty: "≈ 150 g" },
      { name: "Extra-lean beef mince", qty: "≈ 300 g" },
      { name: "Tuna in springwater", qty: "2 large tins" },
      { name: "Biltong", qty: "1 bag (≈ 200 g)" },
      { name: "Eggs", qty: "6 (grab a dozen)" },
    ],
  },
  {
    title: "Dairy & fridge",
    emoji: "🧀",
    items: [
      { name: "Low-fat cottage cheese", qty: "≈ 750 g tub" },
      { name: "Low-fat Greek yoghurt", qty: "1 small tub (≈ 200 g)" },
      { name: "Skim milk", qty: "1 L" },
      { name: "Whey protein", qty: "≈ 12 scoops", note: "smoothies + shakes" },
    ],
  },
  {
    title: "Pantry & carbs",
    emoji: "🍚",
    items: [
      { name: "Rolled oats", qty: "small bag" },
      { name: "Rice", qty: "≈ 300 g dry (or 6 microwave pouches)" },
      { name: "Couscous", qty: "small box (≈ 100 g)" },
      { name: "Wholegrain wraps", qty: "2" },
      { name: "Wholegrain bread", qty: "1 small loaf" },
      { name: "Rice cakes", qty: "1 pack" },
      { name: "Wholegrain crackers", qty: "1 pack" },
    ],
  },
  {
    title: "Fruit & veg",
    emoji: "🥦",
    items: [
      { name: "Bananas", qty: "3" },
      { name: "Small pears", qty: "7", note: "your morning snack" },
      { name: "Sweet potato", qty: "2 small" },
      { name: "Potatoes", qty: "2 medium" },
      { name: "Mixed veg / greens (broccoli, beans…)", qty: "≈ 1.5 kg" },
      { name: "Salad leaves + salad veg", qty: "1 bag", note: "for the wraps" },
    ],
  },
  {
    title: "Check the cupboard",
    emoji: "🧂",
    items: [
      { name: "Light mayonnaise", qty: "as needed" },
      { name: "Light salad dressing", qty: "as needed" },
      { name: "Olive oil", qty: "as needed" },
      { name: "Soy / stir-fry sauce", qty: "as needed" },
    ],
  },
];

/** Total distinct items to buy — handy for a progress count in the UI. */
export const MEAL_PLAN_SHOPPING_COUNT = MEAL_PLAN_SHOPPING.reduce(
  (n, c) => n + c.items.length,
  0
);
