// Keep prioritisation independent of the DOM and of any shopper profiling.
export function homeContext({state, directory = []}) {
  const known = new Map(directory.map(place => [place.id, place]));
  const saved = (state.wander || []).filter(id => known.has(id));
  const visited = new Set(state.visited || []);
  const next = saved.find(id => !visited.has(id));
  const actions = [
    {id:'stores',icon:'bag',label:'Find a store',detail:'Browse the directory',route:['directory','shop']},
    {id:'map',icon:'map',label:'Mall map',detail:'Find your way inside',route:['navigate']},
    {id:'arrival',icon:'route',label:'Getting here',detail:'Directions & parking',route:['commute']},
    {id:'offers',icon:'tag',label:'Offers',detail:'Browse promotions',route:['promotions']},
  ];
  const resume = saved.length ? {kind:'visit',count:saved.length,next:next ? known.get(next).name : '',route:['wander']}
    : state.car ? {kind:'parking',bay:state.car.bay || '',route:['commute']} : null;
  return {actions,resume};
}
