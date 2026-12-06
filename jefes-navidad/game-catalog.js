/* Juego IDs never change: old rounds and scores keep their original references. */
window.NavidadCatalog=(()=>{
 const entries=Object.freeze({
  '01':'🌬️ Sopla o fracasa',
  '03':'🤫 Teléfono escacharrado: edición mímica',
  '04':'🪑 ¡Que no coincidan!',
  '06':'✊ Relevos de piedra, papel o tijera',
  '07':'🧠 Prohibido decir la verdad',
  '08':'🔴 El juego de las manchitas',
  '09':'🎂 ¿Pero tú cuándo naciste?',
  '11':'🎤 ¡Canta la frase!'
 });
 const ids=Object.freeze(Object.keys(entries));
 const includes=id=>Object.hasOwn(entries,id);
 const ready=rows=>Array.isArray(rows)&&ids.every(id=>rows.some(row=>row?.id===id));
 return Object.freeze({entries,ids,includes,ready});
})();
