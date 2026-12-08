export function contextAction(page, state) {
  if (!['home','explore','directory','search','events','promotions','favourites'].includes(page)) return null;
  const count = (state.wander || []).length;
  if (count) return {label:'Continue My Visit', detail:count + (count === 1 ? ' saved stop' : ' saved stops'), route:['wander']};
  if (state.car) return {label:'Find my parking',detail:'Open your saved note',route:['commute']};
  return null;
}
