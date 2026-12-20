// The simulation checks uninterrupted presence. The Creator's read-only
// rehearsal can project this transition without starting the in-game timer.
export const stoolMinutes=5;
export const stoolSetup=activity=>/^Kiteszi a hokedlit(?: a parkoló szélén)?\.?$/iu.test(activity);
export function afterStoolSetup(activity,minutes){
  return stoolSetup(activity)&&minutes>=stoolMinutes?'A hokedlin ül a parkoló szélén.':activity;
}
