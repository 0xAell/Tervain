function signed(value) {
  return value < 0 ? '− ' + Math.abs(value) : '+ ' + value;
}

export function rollText(result, opponent) {
  const { roll, modifier, total, dc, success, skill, otherRoll, opposedRoll, opposedModifier, targetRoll } = result;
  const advantage = Number.isInteger(otherRoll);
  const contested = Number.isInteger(opposedRoll);
  const used = advantage ? Math.max(roll, otherRoll) : roll;
  const prefix = targetRoll && opponent ? opponent + '’s ' + (skill || 'save') + ' · ' :
    skill && result.action !== 'check' ? skill + ' · ' : '';
  const target = contested
    ? `vs ${opponent ? opponent + '’s ' : ''}d20 ${opposedRoll} ${signed(opposedModifier ?? 0)} = ${dc}`
    : `DC ${dc}`;
  const outcome = targetRoll ? (success ? 'Resisted' : 'Charmed')
    : contested && total === dc ? 'Tie · Defender holds' : success ? 'Success' : 'Failure';
  const dice = advantage ? ` · Advantage (rolled ${roll} and ${otherRoll})` : '';
  return `${prefix}d20 ${used} ${signed(modifier)} = ${total}${dice} · ${target} · ${outcome}`;
}
