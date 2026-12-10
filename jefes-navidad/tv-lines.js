/* Two independent decks for the Christmas TV. Each cycles without repeats. */
window.NavidadTVLines=(()=>{
'use strict';
const jokes=[
 '¿Qué tipo de coche lleva Papá Noel? Un «Renol».',
 '¿Cómo se llama el que tiene miedo a Santa Claus? Claustrofóbico.',
 '¿Qué le pasa a Papá Noel cuando le falta un reno? Que tiene insuficiencia renal.',
 '¿Cómo se queda un rey mago después de comer? Pues magordito.',
 '¿Qué es una solterona? Una mujer que ha pasado muchas navidades pero ninguna Nochebuena.',
 '¿Qué le regaló Batman a su mamá para Navidad? Una BatiDora.',
 '¿Sabes por qué se llama Papá Noel así? Porque los regalos te los trae papá, no él.',
 '¿Qué hace un espumillón en el gimnasio? Se pone en forma de árbol.',
 '¿Qué le dice un muñeco de nieve a otro? ¿Tú también hueles a zanahoria?',
 '¿Cuál es el colmo de un belén? Tener un portal sin ascensor.',
 '¿Qué le dijo un polvorón a otro? No hables, que nos deshacemos.',
 '¿Qué puso el árbol en su estado? «Hoy me siento decorado».',
 'El amigo invisible es muy discreto. A mi regalo tampoco lo ha visto nadie.',
 'La bandeja de croquetas ha durado menos que el «ahora llego» del grupo.',
 '«Traed algo ligero», dijeron. Uno trajo una botella vacía.',
 'En el grupo somos doce. Para organizar, dos. Para opinar, catorce.',
 '«Solo una foto». Treinta y siete intentos después, alguien sigue con los ojos cerrados.',
 'Quedamos a las nueve. A las nueve y cinco empieza el concurso de «estoy aparcando».',
 'El «último villancico» dura lo mismo que el último audio del grupo.',
 'El corcho de la sidra salió antes que el primero que dijo «yo me voy pronto».',
 '¿Qué pidió el turrón en el bar? Un duro con hielo.',
 'En esta mesa hay dos tipos de personas: las que quieren croquetas y las que ya se las han comido.',
 'En casa dijeron «no saquéis más comida». Lo aceptamos como sugerencia.',
 'Mi parte favorita de la receta es «reservar». Tengo mucha práctica con los bares.',
 '¿Por qué el cava no sabe guardar un secreto? Porque se le escapa todo en burbujas.',
 'El menú decía «para compartir». Algunos entendieron «para vigilar».',
 'El que dijo «yo no quiero postre» ya va por la tercera cucharada del mío.',
 '¿Qué dijo la uva número trece? «¿Y para esto me habéis hecho venir?».',
 'El queso iba a durar toda la cena. No superó la reunión de bienvenida.',
 'Hicimos una cena de traje: yo traje tortilla, tú trajiste pan.',
 'La estrella del árbol se cree famosa. Siempre sale arriba en todas las fotos.',
 'Hoy el grupo tiene código de vestimenta: jersey feo y estómago optimista.',
 'La lista de Spotify es colaborativa hasta que alguien pone un villancico de ocho minutos.',
 '¿Qué hace el amigo puntual en Navidad? Una tradición que el resto no practica.'
];
const jj=[
 'El turrón no se reparte solo. Los puntos, tampoco.',
 'Estamos comprobando quién se ha portado regular.',
 'Se ruega no sobornar al jurado con croquetas.',
 'Papá Noel trae regalos. JJ trae consecuencias.',
 'Los puntos son provisionales. Las fotos, para siempre.',
 'Si nadie ha entendido las reglas, el ensayo va según lo previsto.',
 'El jurado es imparcial. La bandeja de croquetas, no.',
 'El comodín de la llamada no vale si tenéis al amigo sentado al lado.',
 'El Cuentacopas lleva la cuenta. El grupo lleva la contraria.',
 'La mesa de los mayores está igual de mal, pero tiene mejores excusas.',
 'Se acepta la repetición de postre, no la repetición de la última jugada.',
 'Quien dice «yo no compito» suele acabar pidiendo el VAR.',
 'No se dan puntos por cantar fuerte. Se agradece que lo sepáis.',
 'La clasificación es oficial hasta que alguien saca una servilleta y hace cuentas.',
 'El premio de puntualidad sigue desierto por motivos de puntualidad.',
 'La sobremesa no ha terminado. Solo ha cambiado de portavoz.',
 'Si vuestra estrategia era parecer despistados, está funcionando.',
 'La próxima orden llegará en cuanto el jurado deje el pincho.',
 'Se premia la creatividad. Improvisar las reglas cuenta por separado.',
 'Un empate se puede resolver con elegancia. Aquí preferimos debatirlo.',
 'El que sujete el mando no es el DJ. Que no se venga arriba.',
 'En caso de duda, brindad por el equipo encargado del postre.',
 'No hagáis zoom a la foto de grupo. Mantened la amistad.',
 'Quedan ganas de fiesta. De recoger la mesa, ya veremos.'
];
function deck(lines){
 let left=[],last;
 return ()=>{
  if(!left.length){
   left=lines.slice();
   for(let i=left.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [left[i],left[j]]=[left[j],left[i]];
   }
   if(left.length>1&&left[left.length-1]===last)[left[0],left[left.length-1]]=[left[left.length-1],left[0]];
  }
  return last=left.pop();
 };
}
function rotate(lines,every,prefix=''){
 const next=deck(lines);let current,node,timer;
 const paint=()=>{node.textContent=prefix+current};
 return target=>{
  node=target;
  if(!current)current=next();
  paint();
  if(!timer)timer=setInterval(()=>{
   if(document.hidden||!node.isConnected)return;
   current=next();paint();
  },every);
 };
}
return Object.freeze({joke:rotate(jokes,18000),signoff:rotate(jj,27000,'🎄 JJ avisa: ')});
})();
