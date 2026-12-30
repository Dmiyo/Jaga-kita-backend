export function calculateNutrition(food, grams = 100, target = 'anak') {
  const safeGrams = Math.max(1, Number(grams) || 100);
  const factor = safeGrams / 100;

  const calories = Math.round(food.per100g.calories * factor);
  const carbs = Number((food.per100g.carbs * factor).toFixed(1));
  const protein = Number((food.per100g.protein * factor).toFixed(1));
  const fat = Number((food.per100g.fat * factor).toFixed(1));

  const isSuitable = protein >= 10 && fat <= 25;

  return {
    foodName: food.name,
    grams: safeGrams,
    calories,
    nutrition: { carbs, protein, fat },
    evaluation: isSuitable
      ? {
          isSuitable: true,
          title: 'Sudah sesuai!',
          description: `Kandungan gizi sudah memenuhi kebutuhan harian ${target}`,
        }
      : {
          isSuitable: false,
          title: 'Perlu penyesuaian',
          description: `Tambahkan sumber protein atau kurangi porsi lemak untuk kebutuhan harian ${target}`,
        },
    suggestion: {
      emoji: '🍎',
      title: 'Tambahkan Buah',
      description: 'Untuk memenuhi kebutuhan serat.',
    },
  };
}
