// Keep prioritisation independent of the DOM and of any shopper profiling.
export function homeContext({state, directory = []}) {
  const known = new Map(directory.map(place => [place.id, place]));
  const saved = (state.wander || []).filter(id => known.has(id));
  const visited = new Set(state.visited || []);
  const next = saved.find(id => !visited.has(id));
  const actions = [
    {id:'navigate',icon:'map',label:'Navigate',detail:'Find a store',route:['navigate']},
    {id:'offers',icon:'tag',label:'Offers',detail:'Browse promotions',route:['promotions']},
    {id:'parking',icon:'car',label:'Parking',detail:state.car ? 'Find your note' : 'Plan your arrival',route:['commute']},
    {id:'stores',icon:'bag',label:'Stores',detail:'Browse the directory',route:['directory','shop']},
  ];
  const resume = saved.length ? {kind:'visit',count:saved.length,next:next ? known.get(next).name : '',route:['wander']}
    : state.car ? {kind:'parking',bay:state.car.bay || '',route:['commute']} : null;
  return {actions,resume};
}
