/**
 * Conjuros del SRD 5.1 (© Wizards of the Coast, CC-BY-4.0). Datos del SRD; nombres y explicaciones, propios.
 * Una línea por conjuro: nivel|nombre|escuela|tiempo|alcance|duración|c=concentración r=ritual|componentes|clases|a=ataque a distancia m=cuerpo a cuerpo o salvación|daño|con más nivel|área|qué hace
 */
const T = `
0|Salpicadura ácida|Conjuración|Acción|18 m|Instantáneo||VS|sz|dex none|1d6 ácido|sube a nivel 5, 11 y 17||Una burbuja de ácido golpea a una criatura, o a dos que estén juntas.
0|Toque helado|Nigromancia|Acción|36 m|1 ronda||VS|swz|a|1d8 necrótico|sube a nivel 5, 11 y 17||Una mano espectral hiere al objetivo, que no puede recuperar vida hasta tu próximo turno. Un muerto viviente además te ataca con desventaja.
0|Luces danzantes|Evocación|Acción|36 m|1 minuto|c|VSM|bsz|||||Creas hasta cuatro luces flotantes que mueves con una acción adicional.
0|Saber druídico|Transmutación|Acción|9 m|Instantáneo||VS|d|||||Pequeño efecto natural: predecir el tiempo, abrir una flor, encender una vela o imitar a un animal.
0|Descarga sobrenatural|Evocación|Acción|36 m|Instantáneo||VS|w|a|1d10 fuerza|||Un rayo de energía. A nivel 5 lanzas dos, a nivel 11 tres y a nivel 17 cuatro, contra uno o varios objetivos.
0|Descarga de fuego|Evocación|Acción|36 m|Instantáneo||VS|sz|a|1d10 fuego|sube a nivel 5, 11 y 17||Lanzas una llama contra una criatura u objeto. Prende lo inflamable que nadie lleve encima.
0|Orientación|Adivinación|Acción|Toque|1 minuto|c|VS|cd|||||El objetivo suma 1d4 a una prueba de característica que elija, antes o después de tirar.
0|Luz|Evocación|Acción|Toque|1 hora||VM|bcsz|dex none||||Un objeto brilla como una antorcha: 6 m de luz intensa y 6 m más de luz tenue. Si lo lleva un enemigo, puede salvar.
0|Mano de mago|Conjuración|Acción|9 m|1 minuto||VS|bswz|||||Una mano espectral mueve objetos de hasta 5 kg, abre puertas o recoge cosas. No puede atacar.
0|Remendar|Transmutación|1 minuto|Toque|Instantáneo||VSM|cbdsz|||||Reparas una rotura pequeña de un objeto: una cadena, una llave, un odre.
0|Mensaje|Transmutación|Acción|36 m|1 ronda||VSM|bsz|||||Susurras a una criatura a distancia; solo ella lo oye y puede responderte.
0|Ilusión menor|Ilusión|Acción|9 m|1 minuto||SM|bswz|||||Creas un sonido o la imagen quieta de un objeto de hasta 1,5 m. Se descubre examinándola.
0|Rociada venenosa|Conjuración|Acción|3 m|Instantáneo||VS|swzd|con none|1d12 veneno|sube a nivel 5, 11 y 17||Una nube de gas tóxico sale de tu mano contra una criatura cercana.
0|Prestidigitación|Transmutación|Acción|3 m|1 hora||VS|bswz|||||Trucos menores: limpiar, ensuciar, calentar, dar sabor, encender una vela o hacer una marca.
0|Crear llama|Conjuración|Acción|Tú|10 minutos||VS|d|a|1d8 fuego|sube a nivel 5, 11 y 17||Una llama en tu mano ilumina y puedes lanzarla a 9 m con un ataque.
0|Rayo de escarcha|Evocación|Acción|18 m|Instantáneo||VS|sz|a|1d8 frío|sube a nivel 5, 11 y 17||Un rayo helado reduce la velocidad del objetivo en 3 m hasta tu próximo turno.
0|Resistencia|Abjuración|Acción|Toque|1 minuto|c|VSM|cd|||||El objetivo suma 1d4 a una salvación que elija.
0|Llama sagrada|Evocación|Acción|18 m|Instantáneo||VS|c|dex none|1d8 radiante|sube a nivel 5, 11 y 17||Un resplandor cae sobre el objetivo. La cobertura no le ayuda.
0|Garrote mágico|Transmutación|Acción adicional|Toque|1 minuto||VSM|d|||||Tu garrote o bastón usa tu aptitud mágica para atacar y su daño pasa a ser 1d8.
0|Agarre electrizante|Evocación|Acción|Toque|Instantáneo||VS|sz|m|1d8 relámpago|sube a nivel 5, 11 y 17||Descarga al tocar. Tienes ventaja si lleva armadura de metal, y pierde su reacción hasta su turno.
0|Perdonar a los moribundos|Nigromancia|Acción|Toque|Instantáneo||VS|c|||||Estabilizas a una criatura que está a 0 de vida.
0|Taumaturgia|Transmutación|Acción|9 m|1 minuto||V|c|||||Señal de poder divino: voz atronadora, temblores, llamas que cambian u ojos que brillan.
0|Golpe certero|Adivinación|Acción|9 m|1 ronda|c|S|bswz|||||Tienes ventaja en tu primer ataque contra el objetivo en tu próximo turno.
0|Burla cruel|Encantamiento|Acción|18 m|Instantáneo||V|b|wis none|1d4 psíquico|sube a nivel 5, 11 y 17||Un insulto mágico hiere al objetivo y le da desventaja en su próximo ataque.
1|Alarma|Abjuración|1 minuto|9 m|8 horas|r|VSM|rz||||cubo de 6 m|Te avisa si alguien entra en la zona, con una campana o solo en tu mente.
1|Amistad con animales|Encantamiento|Acción|9 m|24 horas||VSM|bdr|wis none||||Una bestia poco inteligente queda hechizada y ve que no quieres hacerle daño.
1|Perdición|Encantamiento|Acción|9 m|1 minuto|c|VSM|bc|cha none||||Hasta tres criaturas restan 1d4 a sus ataques y salvaciones.
1|Bendición|Encantamiento|Acción|9 m|1 minuto|c|VSM|cp|||||Hasta tres criaturas suman 1d4 a sus ataques y salvaciones.
1|Manos ardientes|Evocación|Acción|Tú|Instantáneo||VS|sz|dex half|3d6 fuego|+1d6|cono de 4,5 m|Un abanico de llamas sale de tus dedos y prende lo inflamable.
1|Hechizar persona|Encantamiento|Acción|9 m|1 hora||VS|bdswz|wis none||||Un humanoide te ve como un amigo. Tiene ventaja en la salvación si estáis luchando, y al acabar lo sabe.
1|Rociada de color|Ilusión|Acción|Tú|1 ronda||VSM|sz||6d10 puntos de vida|+2d10|cono de 4,5 m|Destellos que ciegan a tantas criaturas como cubran 6d10 puntos de vida, empezando por las más débiles.
1|Orden imperiosa|Encantamiento|Acción|18 m|1 ronda||V|cp|wis none||||Das una orden de una palabra (huye, suelta, detente…) que cumple en su próximo turno.
1|Entender idiomas|Adivinación|Acción|Tú|1 hora|r|VSM|bswz|||||Entiendes cualquier idioma que oigas o que leas tocando el texto.
1|Crear o destruir agua|Transmutación|Acción|9 m|Instantáneo||VSM|cd||||cubo de 9 m|Creas hasta 40 litros de agua, haces llover en la zona o destruyes agua y niebla.
1|Curar heridas|Evocación|Acción|Toque|Instantáneo||VS|bcdpr||cura 1d8 + tu modificador|+1d8||La criatura que tocas recupera vida. No afecta a muertos vivientes ni a constructos.
1|Detectar el mal y el bien|Adivinación|Acción|Tú|10 minutos|c|VS|cp||||esfera de 9 m de radio|Sabes si hay cerca aberraciones, celestiales, elementales, feéricos, infernales o muertos vivientes, y dónde.
1|Detectar magia|Adivinación|Acción|Tú|10 minutos|cr|VS|bcdprsz||||esfera de 9 m de radio|Notas la magia cercana y, con una acción, ves su aura y su escuela.
1|Detectar veneno y enfermedad|Adivinación|Acción|Tú|10 minutos|cr|VSM|cdpr||||esfera de 9 m de radio|Notas la presencia y el tipo de venenos, criaturas venenosas y enfermedades.
1|Disfrazarse|Ilusión|Acción|Tú|1 hora||VS|bsz|||||Cambias tu aspecto y el de tu ropa. Al tacto se nota, y se descubre con Investigación contra tu CD.
1|Favor divino|Evocación|Acción adicional|Tú|1 minuto|c|VS|p||1d4 radiante|||Tus ataques con arma causan 1d4 de daño radiante adicional.
1|Enmarañar|Conjuración|Acción|27 m|1 minuto|c|VS|d|str none|||cubo de 6 m|Plantas que apresan a quien falle y hacen difícil el terreno. Se sueltan con la acción y Fuerza.
1|Retirada expeditiva|Transmutación|Acción adicional|Tú|10 minutos|c|VS|swz|||||Puedes Correr como acción adicional, ahora y en cada turno.
1|Fuego feérico|Evocación|Acción|18 m|1 minuto|c|V|bd|dex none|||cubo de 6 m|Los que fallen brillan: se les ataca con ventaja y no pueden volverse invisibles.
1|Falsa vida|Nigromancia|Acción|Tú|1 hora||VSM|sz||1d4+4 vida temporal|+5||Ganas puntos de vida temporales.
1|Caída de pluma|Transmutación|Reacción|18 m|1 minuto||VM|bsz|||||Hasta cinco criaturas que caen bajan despacio y no se hacen daño.
1|Encontrar familiar|Conjuración|1 hora|3 m|Instantáneo|r|VSM|z|||||Un espíritu con forma de animal te sirve: explora, ayuda y puedes ver por sus ojos. No ataca.
1|Disco flotante|Conjuración|Acción|9 m|1 hora|r|VSM|z|||||Un disco de fuerza te sigue y carga hasta 225 kg.
1|Nube de niebla|Conjuración|Acción|36 m|1 hora|c|VS|drsz||||esfera de 6 m de radio|Una esfera de niebla en la que no se ve nada.
1|Buenas bayas|Transmutación|Acción|Toque|Instantáneo||VSM|dr|||||Creas diez bayas. Comer una cura 1 punto de vida y alimenta un día entero.
1|Grasa|Conjuración|Acción|18 m|1 minuto||VSM|z|dex none|||cubo de 3 m|El suelo resbala: quien esté en la zona, entre o acabe ahí su turno cae derribado si falla.
1|Saeta guiadora|Evocación|Acción|36 m|1 ronda||VS|c|a|4d6 radiante|+1d6||Un destello hiere al objetivo, y el próximo ataque contra él tiene ventaja.
1|Palabra de curación|Evocación|Acción adicional|18 m|Instantáneo||V|bcd||cura 1d4 + tu modificador|+1d4||Curas a distancia con una sola palabra, sin gastar tu acción.
1|Reprensión infernal|Evocación|Reacción|18 m|Instantáneo||VS|w|dex half|2d10 fuego|+1d10||Cuando te hieren, respondes envolviendo en llamas a quien lo hizo.
1|Heroísmo|Encantamiento|Acción|Toque|1 minuto|c|VS|bp|||||El objetivo no puede ser asustado y al empezar cada turno gana vida temporal igual a tu modificador.
1|Risa horrible|Encantamiento|Acción|9 m|1 minuto|c|VSM|bz|wis none||||El objetivo cae al suelo riendo, incapacitado. Repite la salvación cada turno y al recibir daño.
1|Marca del cazador|Adivinación|Acción adicional|27 m|1 hora|c|V|r|||||Tus ataques con arma contra el objetivo causan 1d6 más, y lo rastreas con ventaja. Si muere, marcas a otro.
1|Identificar|Adivinación|1 minuto|Toque|Instantáneo|r|VSM|bz|||||Descubres las propiedades de un objeto mágico y cómo se usa.
1|Escritura ilusoria|Ilusión|1 minuto|Toque|10 días|r|SM|bwz|||||Escribes un texto que solo entiende quien tú elijas. Los demás ven otra cosa.
1|Infligir heridas|Nigromancia|Acción|Toque|Instantáneo||VS|c|m|3d10 necrótico|+1d10||Tu toque causa un gran daño necrótico.
1|Salto|Transmutación|Acción|Toque|1 minuto||VSM|drsz|||||La distancia de salto del objetivo se triplica.
1|Zancada prodigiosa|Transmutación|Acción|Toque|1 hora||VSM|bdrz|||||La velocidad del objetivo aumenta en 3 m.
1|Armadura de mago|Abjuración|Acción|Toque|8 horas||VSM|sz|||||Sin armadura, la CA del objetivo pasa a ser 13 + su Destreza.
1|Proyectil mágico|Evocación|Acción|36 m|Instantáneo||VS|sz||3d4+3 fuerza|un dardo más||Tres dardos de 1d4+1 que aciertan siempre. Reparte los dardos como quieras.
1|Protección contra el mal y el bien|Abjuración|Acción|Toque|10 minutos|c|VSM|cpwz|||||Las criaturas de otros planos y los muertos vivientes atacan al objetivo con desventaja y no pueden hechizarlo, asustarlo ni poseerlo.
1|Purificar comida y bebida|Transmutación|Acción|3 m|Instantáneo|r|VS|cdp|||||La comida y la bebida de la zona quedan libres de veneno y enfermedad.
1|Santuario|Abjuración|Acción adicional|9 m|1 minuto||VSM|c|||||Quien quiera atacar al objetivo debe superar una salvación de Sabiduría o elegir a otro. Acaba si el protegido ataca.
1|Escudo|Abjuración|Reacción|Tú|1 ronda||VS|sz|||||Una barrera te da +5 a la CA hasta tu próximo turno, también contra el ataque que la provoca. Anula los proyectiles mágicos.
1|Escudo de la fe|Abjuración|Acción adicional|18 m|10 minutos|c|VSM|cp|||||El objetivo gana +2 a la CA.
1|Imagen silenciosa|Ilusión|Acción|18 m|10 minutos|c|VSM|bsz||||cubo de 4,5 m|Creas la imagen de algo, sin sonido ni olor. Puedes moverla con tu acción.
1|Dormir|Encantamiento|Acción|27 m|1 minuto||VSM|bsz||5d8 puntos de vida|+2d8|esfera de 6 m de radio|Duermes a tantas criaturas como cubran 5d8 puntos de vida, empezando por las que tengan menos. Despiertan si reciben daño.
1|Hablar con los animales|Adivinación|Acción|Tú|10 minutos|r|VS|bdr|||||Entiendes a las bestias y puedes hablar con ellas.
1|Onda atronadora|Evocación|Acción|Tú|Instantáneo||VS|bdsz|con half|2d8 trueno|+1d8|cubo de 4,5 m|Una onda de choque daña y empuja 3 m a quien falle. Se oye a 90 m.
1|Sirviente invisible|Conjuración|Acción|18 m|1 hora|r|VSM|bwz|||||Una fuerza invisible hace tareas sencillas: limpiar, servir, abrir puertas.
2|Flecha ácida|Evocación|Acción|27 m|Instantáneo||VSM|z|a|4d4 ácido|+1d4||Daña al acertar y causa 2d4 más al final del siguiente turno del objetivo. Si fallas, hace la mitad del daño inicial.
2|Auxilio|Abjuración|Acción|9 m|8 horas||VSM|cp|||||Hasta tres criaturas aumentan en 5 su vida máxima y su vida actual.
2|Alterar el propio aspecto|Transmutación|Acción|Tú|1 hora|c|VS|sz|||||Cambias tu cuerpo: respiras bajo el agua, modificas tu apariencia o te crecen armas naturales.
2|Mensajero animal|Encantamiento|Acción|9 m|24 horas|r|VSM|bdr|||||Una bestia diminuta lleva un mensaje de hasta 25 palabras al lugar que le digas.
2|Cerradura arcana|Abjuración|Acción|Toque|Hasta disiparlo||VSM|z|||||Una puerta o cofre queda cerrado con magia. Tú lo abres sin problema; forzarlo es más difícil (+10 a la CD).
2|Aura mágica del arcanista|Ilusión|Acción|Toque|24 horas||VSM|z|||||Engañas a la magia de detección sobre una criatura u objeto.
2|Augurio|Adivinación|1 minuto|Tú|Instantáneo|r|VSM|c|||||Preguntas por algo que harás en la próxima media hora: la respuesta es bien, mal, ambas o nada.
2|Piel de corteza|Transmutación|Acción|Toque|1 hora|c|VSM|dr|||||La CA del objetivo no puede ser menor de 16.
2|Ceguera o sordera|Nigromancia|Acción|9 m|1 minuto||V|bcsz|con none||||El objetivo queda cegado o ensordecido. Repite la salvación cada turno.
2|Desenfoque|Ilusión|Acción|Tú|1 minuto|c|V|sz|||||Tu cuerpo se ve borroso: te atacan con desventaja.
2|Castigo marcador|Evocación|Acción adicional|Tú|1 minuto|c|V|p||2d6 radiante|+1d6||Tu próximo golpe con arma causa daño radiante adicional y hace visible al objetivo.
2|Calmar emociones|Encantamiento|Acción|18 m|1 minuto|c|VS|bc|cha none|||esfera de 6 m de radio|Quitas el miedo y el hechizo a los afectados, o haces que dejen de ser hostiles.
2|Llama permanente|Evocación|Acción|Toque|Hasta disiparlo||VSM|cz|||||Una llama que no quema ni se apaga ilumina como una antorcha.
2|Oscuridad|Evocación|Acción|18 m|10 minutos|c|VM|swz||||esfera de 4,5 m de radio|Oscuridad mágica que ni la visión en la oscuridad atraviesa. Puede ir pegada a un objeto.
2|Visión en la oscuridad|Transmutación|Acción|Toque|8 horas||VSM|drsz|||||El objetivo ve en la oscuridad hasta 18 m.
2|Detectar pensamientos|Adivinación|Acción|Tú|1 minuto|c|VSM|bsz|||||Lees los pensamientos superficiales de una criatura. Para profundizar, salva con Sabiduría.
2|Potenciar característica|Transmutación|Acción|Toque|1 hora|c|VSM|bcds|||||Ventaja en las pruebas de una característica. Con Constitución, además, 2d6 de vida temporal.
2|Agrandar o reducir|Transmutación|Acción|9 m|1 minuto|c|VSM|sz|con none||||Aumentas el tamaño del objetivo (sus armas causan 1d4 más) o lo reduces (1d4 menos).
2|Cautivar|Encantamiento|Acción|18 m|1 minuto||VS|bw|wis none||||Quienes te escuchan tienen desventaja para percibir cualquier cosa que no seas tú.
2|Encontrar corcel|Conjuración|10 minutos|9 m|Instantáneo||VS|p|||||Un espíritu leal se convierte en tu montura y lucha contigo.
2|Encontrar trampas|Adivinación|Acción|36 m|Instantáneo||VS|cdr|||||Sabes si hay trampas a la vista y de qué tipo, pero no dónde están.
2|Hoja de fuego|Evocación|Acción adicional|Tú|10 minutos|c|VSM|d|m|3d6 fuego|+1d6 cada dos niveles||Una espada de fuego aparece en tu mano. Atacas con ella usando tu acción.
2|Esfera de llamas|Conjuración|Acción|18 m|1 minuto|c|VSM|dz|dex half|2d6 fuego|+1d6||Una bola de fuego que mueves con la acción adicional. Quema a quien acabe su turno a 1,5 m o a quien embista.
2|Reposo tranquilo|Nigromancia|Acción|Toque|10 días|r|VSM|cz|||||Un cadáver no se descompone ni puede volver como muerto viviente.
2|Ráfaga de viento|Evocación|Acción|Tú|1 minuto|c|VSM|dsz|str none|||línea de 18 m|Un viento fuerte empuja 4,5 m a quien falle y dificulta avanzar contra él.
2|Calentar metal|Transmutación|Acción|18 m|1 minuto|c|VSM|bd|con |2d8 fuego|+1d8||Un objeto de metal se pone al rojo. Quien lo lleve sufre daño y debe soltarlo o tener desventaja. Repites el daño con la acción adicional.
2|Inmovilizar persona|Encantamiento|Acción|18 m|1 minuto|c|VSM|bcdswz|wis none||||Un humanoide queda paralizado. Repite la salvación cada turno.
2|Invisibilidad|Ilusión|Acción|Toque|1 hora|c|VSM|bswz|||||El objetivo es invisible hasta que ataque o lance un conjuro.
2|Abrir|Transmutación|Acción|18 m|Instantáneo||V|bsz|||||Abre una cerradura, puerta o cofre. Se oye a 90 m.
2|Restablecimiento menor|Abjuración|Acción|Toque|Instantáneo||VS|bcdpr|||||Curas una enfermedad o quitas cegado, ensordecido, paralizado o envenenado.
2|Levitar|Transmutación|Acción|18 m|10 minutos|c|VSM|sz|||||Una criatura u objeto de hasta 225 kg sube hasta 6 m y queda flotando. Quien no quiera, salva con Constitución.
2|Localizar animales o plantas|Adivinación|Acción|Tú|Instantáneo|r|VSM|bdr|||||Sabes dónde está el animal o la planta más cercana de un tipo, hasta 7,5 km.
2|Localizar objeto|Adivinación|Acción|Tú|10 minutos|c|VSM|bcdprz|||||Notas la dirección de un objeto que conoces, hasta 300 m. El plomo lo bloquea.
2|Boca mágica|Ilusión|1 minuto|9 m|Hasta disiparlo|r|VSM|bz|||||Un objeto dice un mensaje cuando ocurre lo que tú decidas.
2|Arma mágica|Transmutación|Acción adicional|Toque|1 hora|c|VS|pz|||||Un arma normal pasa a ser mágica, con +1 al ataque y al daño.
2|Imagen múltiple|Ilusión|Acción|Tú|1 minuto||VS|swz|||||Tres copias tuyas confunden a quien ataca: el golpe puede ir a una de ellas.
2|Paso brumoso|Conjuración|Acción adicional|Tú|Instantáneo||V|swz|||||Te teletransportas hasta 9 m a un lugar que veas.
2|Rayo de luna|Evocación|Acción|36 m|1 minuto|c|VSM|d|con half|2d10 radiante|+1d10|cilindro de 1,5 m de radio|Un haz de luz daña a quien entre o empiece su turno en él. Lo mueves 18 m con tu acción.
2|Pasar sin rastro|Abjuración|Acción|Tú|1 hora|c|VSM|dr|||||Tú y los tuyos, a 9 m, sumáis +10 a Sigilo y no dejáis huellas.
2|Plegaria de curación|Evocación|10 minutos|9 m|Instantáneo||V|c||cura 2d8 + tu modificador|+1d8||Hasta seis criaturas recuperan vida. Tarda diez minutos: es para después del combate.
2|Protección contra el veneno|Abjuración|Acción|Toque|1 hora||VS|cdpr|||||Neutralizas un veneno y el objetivo tiene ventaja contra envenenarse y resistencia al daño de veneno.
2|Rayo de debilitamiento|Nigromancia|Acción|18 m|1 minuto|c|VS|wz|a||||Los ataques del objetivo que usan Fuerza causan la mitad de daño. Salva cada turno para librarse.
2|Truco de la cuerda|Transmutación|Acción|Toque|1 hora||VSM|z|||||Una cuerda sube a un espacio oculto donde caben ocho criaturas.
2|Rayo abrasador|Evocación|Acción|36 m|Instantáneo||VS|sz|a|2d6 fuego|un rayo más||Lanzas tres rayos, cada uno con su ataque, al mismo objetivo o a varios.
2|Ver invisibilidad|Adivinación|Acción|Tú|1 hora||VSM|bsz|||||Ves lo invisible y lo que está en el plano etéreo.
2|Estallar|Evocación|Acción|18 m|Instantáneo||VSM|bswz|con half|3d8 trueno|+1d8|esfera de 3 m de radio|Un ruido insoportable daña a todos en la zona. Lo hecho de piedra o metal salva con desventaja.
2|Silencio|Ilusión|Acción|36 m|10 minutos|cr|VS|bcr||||esfera de 6 m de radio|En la zona no hay sonido: no se pueden lanzar conjuros con palabras.
2|Trepar cual arácnido|Transmutación|Acción|Toque|1 hora|c|VSM|swz|||||El objetivo anda por paredes y techos con las manos libres.
2|Crecimiento espinoso|Transmutación|Acción|45 m|10 minutos|c|VSM|dr||2d4 perforante||cilindro de 6 m de radio|El suelo se llena de pinchos: 2d4 de daño por cada 1,5 m que se avance. No se nota a simple vista.
2|Arma espiritual|Evocación|Acción adicional|18 m|1 minuto||VS|c|m|1d8 fuerza + tu modificador|+1d8 cada dos niveles||Un arma flotante ataca cuando apareces y luego con tu acción adicional. Se mueve 6 m por turno.
2|Sugestión|Encantamiento|Acción|9 m|8 horas|c|VM|bswz|wis none||||Propones algo que suene razonable y el objetivo lo hace.
2|Vínculo protector|Abjuración|Acción|Toque|1 hora||VSM|c|||||El objetivo gana +1 a CA y salvaciones y resistencia a todo el daño. Tú recibes el mismo daño que él.
2|Telaraña|Conjuración|Acción|18 m|1 hora|c|VSM|sz|dex none|||cubo de 6 m|Telarañas que apresan a quien falle y dificultan el paso. Arden con facilidad.
2|Zona de la verdad|Encantamiento|Acción|18 m|10 minutos||VS|bcp|cha none|||esfera de 4,5 m de radio|Quien falle no puede mentir a sabiendas dentro de la zona. Tú sabes quién ha fallado.
3|Animar a los muertos|Nigromancia|1 minuto|3 m|Instantáneo||VSM|cz|||||Un cadáver o un montón de huesos se convierte en zombi o esqueleto a tus órdenes durante 24 horas.
3|Faro de esperanza|Abjuración|Acción|9 m|1 minuto|c|VS|c|||||Los elegidos tienen ventaja en salvaciones de Sabiduría y de muerte, y reciben la curación máxima.
3|Lanzar maldición|Nigromancia|Acción|Toque|1 minuto|c|VS|bcz|wis none||||Maldices al objetivo: desventaja con una característica, contra ti, perder turnos o 1d8 de daño extra.
3|Parpadeo|Transmutación|Acción|Tú|1 minuto||VS|sz|||||Al final de cada turno tiras 1d20: con 11 o más desapareces al plano etéreo hasta el siguiente.
3|Llamar al relámpago|Conjuración|Acción|36 m|10 minutos|c|VS|d|dex half|3d10 relámpago|+1d10|esfera de 1,5 m de radio|Una nube de tormenta deja caer un rayo donde digas, en cada turno, con tu acción.
3|Clarividencia|Adivinación|10 minutos|1,5 km|10 minutos|c|VSM|bcsz|||||Ves u oyes a través de un sensor invisible en un lugar que conozcas.
3|Conjurar animales|Conjuración|Acción|18 m|1 hora|c|VS|dr|||||Aparecen espíritus con forma de bestia que luchan por ti: una fuerte o varias débiles.
3|Contrahechizo|Abjuración|Reacción|18 m|Instantáneo||S|swz|||||Interrumpes un conjuro de nivel 3 o menor. Si es mayor, prueba de tu aptitud mágica contra 10 + su nivel.
3|Crear comida y agua|Conjuración|Acción|9 m|Instantáneo||VS|cdp|||||Comida y agua para quince personas durante un día.
3|Luz del día|Evocación|Acción|18 m|1 hora||VS|cdprs||||esfera de 18 m de radio|Una esfera de luz intensa que disipa la oscuridad mágica de nivel 3 o menor.
3|Disipar magia|Abjuración|Acción|36 m|Instantáneo||VS|bcdpswz|||||Acabas con los conjuros de nivel 3 o menor que haya en el objetivo. Si es mayor, prueba contra 10 + su nivel.
3|Miedo|Ilusión|Acción|Tú|1 minuto|c|VSM|bswz|wis none|||cono de 9 m|Los que fallen sueltan lo que llevan y huyen de ti asustados.
3|Bola de fuego|Evocación|Acción|45 m|Instantáneo||VSM|sz|dex half|8d6 fuego|+1d6|esfera de 6 m de radio|Una explosión de llamas llena la zona y dobla las esquinas.
3|Volar|Transmutación|Acción|Toque|10 minutos|c|VSM|swz|||||El objetivo vuela a 18 m por turno.
3|Forma gaseosa|Transmutación|Acción|Toque|1 hora|c|VSM|swz|||||El objetivo se vuelve una nube que vuela a 3 m, pasa por rendijas y resiste el daño no mágico.
3|Glifo custodio|Abjuración|1 hora|Toque|Hasta disiparlo||VSM|bcz|||||Una trampa mágica que estalla (5d8, salvación de Destreza) o lanza un conjuro guardado cuando ocurre lo que decidas.
3|Acelerar|Transmutación|Acción|9 m|1 minuto|c|VSM|sz|||||El objetivo dobla su velocidad, gana +2 a CA, ventaja en Destreza y una acción extra limitada. Al acabar pierde un turno.
3|Patrón hipnótico|Ilusión|Acción|36 m|1 minuto|c|SM|bswz|wis none|||cubo de 9 m|Los que fallen quedan hechizados e incapacitados. Despiertan si reciben daño o si alguien los sacude.
3|Relámpago|Evocación|Acción|Tú|Instantáneo||VSM|sz|dex half|8d6 relámpago|+1d6|línea de 30 m|Un rayo en línea recta de 1,5 m de ancho.
3|Círculo mágico|Abjuración|1 minuto|3 m|1 hora||VSM|cpwz|cha |||cilindro de 3 m de radio|Un cilindro que cierto tipo de criatura no puede cruzar, ni para entrar ni para salir.
3|Imagen mayor|Ilusión|Acción|36 m|10 minutos|c|VSM|bswz|||||Una ilusión con sonido, olor y temperatura, de hasta 6 m.
3|Palabra de curación en masa|Evocación|Acción adicional|18 m|Instantáneo||V|c||cura 1d4 + tu modificador|+1d4||Hasta seis criaturas recuperan vida a distancia.
3|Fundirse con la piedra|Transmutación|Acción|Toque|8 horas|r|VS|c|||||Entras en una roca y te escondes dentro.
3|Indetectable|Abjuración|Acción|Toque|8 horas||VSM|brz|||||La magia de adivinación no puede encontrar al objetivo.
3|Corcel fantasmal|Ilusión|1 minuto|9 m|1 hora|r|VS|z|||||Un caballo casi real que corre a 30 m por turno.
3|Crecimiento vegetal|Transmutación|Acción|45 m|Instantáneo||VS|bdr|||||Las plantas crecen tanto que cruzar cuesta cuatro veces más, o enriqueces los cultivos durante un año.
3|Protección contra la energía|Abjuración|Acción|Toque|1 hora|c|VS|cdrsz|||||Resistencia a ácido, frío, fuego, relámpago o trueno.
3|Levantar maldición|Abjuración|Acción|Toque|Instantáneo||VS|cpwz|||||Acabas con las maldiciones de una criatura o rompes el vínculo con un objeto maldito.
3|Revivir|Conjuración|Acción|Toque|Instantáneo||VSM|cp|||||Alguien que murió hace menos de un minuto vuelve con 1 punto de vida. Gasta diamantes por 300 po.
3|Recado|Evocación|Acción|Sin límite|1 ronda||VSM|bcz|||||Envías 25 palabras a alguien que conozcas, esté donde esté, y puede responder.
3|Tormenta de aguanieve|Conjuración|Acción|45 m|1 minuto|c|VSM|dsz|dex none|||cilindro de 12 m de radio|Hielo y niebla: no se ve, se resbala y se pierde la concentración.
3|Ralentizar|Transmutación|Acción|36 m|1 minuto|c|VSM|sz|wis none|||cubo de 12 m|Hasta seis criaturas se mueven la mitad, pierden 2 de CA y solo pueden hacer acción o acción adicional.
3|Hablar con los muertos|Nigromancia|Acción|3 m|10 minutos||VSM|bc|||||Un cadáver responde cinco preguntas con lo que sabía en vida.
3|Hablar con las plantas|Transmutación|Acción|Tú|10 minutos||VS|bdr||||esfera de 9 m de radio|Las plantas te cuentan lo ocurrido en el último día y te abren paso.
3|Espíritus guardianes|Conjuración|Acción|Tú|10 minutos|c|VSM|c|wis half|3d8 radiante|+1d8||Espíritus giran a tu alrededor, a 4,5 m: frenan a los enemigos y los dañan al entrar o empezar su turno.
3|Nube apestosa|Conjuración|Acción|27 m|1 minuto|c|VSM|bsz|con none|||esfera de 6 m de radio|Un gas nauseabundo tapa la vista; quien falle pierde su acción con arcadas.
3|Choza diminuta|Evocación|1 minuto|Tú|8 horas|r|VSM|bz||||esfera de 3 m de radio|Una cúpula protege a tu grupo mientras descansa. Desde fuera no se ve ni se entra.
3|Don de lenguas|Adivinación|Acción|Toque|1 hora||VM|bcswz|||||El objetivo entiende todos los idiomas y todos le entienden.
3|Toque vampírico|Nigromancia|Acción|Tú|1 minuto|c|VS|wz|m|3d6 necrótico|+1d6||Tu toque daña y recuperas la mitad del daño causado. Repites con tu acción.
3|Respirar bajo el agua|Transmutación|Acción|9 m|24 horas|r|VSM|drsz|||||Hasta diez criaturas respiran bajo el agua.
3|Caminar sobre las aguas|Transmutación|Acción|9 m|1 hora|r|VSM|cdrs|||||Hasta diez criaturas andan sobre agua, barro, nieve o lava.
3|Muro de viento|Evocación|Acción|36 m|1 minuto|c|VSM|dr|str half|3d8 contundente||línea de 15 m|Un muro de viento daña al aparecer, desvía flechas y aparta el gas y a los voladores pequeños.
4|Ojo arcano|Adivinación|Acción|9 m|1 hora|c|VSM|cz|||||Un ojo invisible que ve en la oscuridad explora por ti. Lo mueves 9 m con tu acción.
4|Destierro|Abjuración|Acción|18 m|1 minuto|c|VSM|cpswz|cha none||||El objetivo desaparece a otro plano. Si no era de este mundo y aguantas el minuto, no vuelve.
4|Tentáculos negros|Conjuración|Acción|27 m|1 minuto|c|VSM|z|dex none|3d6 contundente||cubo de 6 m|Tentáculos apresan y golpean a quien esté en la zona; siguen dañando cada turno.
4|Marchitar|Nigromancia|Acción|9 m|Instantáneo||VS|dswz|con half|8d8 necrótico|+1d8||Absorbes la vida del objetivo. Las plantas salvan con desventaja y reciben el máximo.
4|Compulsión|Encantamiento|Acción|9 m|1 minuto|c|VS|b|wis none||||Los que fallen se mueven cada turno en la dirección que tú digas.
4|Confusión|Encantamiento|Acción|27 m|1 minuto|c|VSM|bdsz|wis none|||esfera de 3 m de radio|Los que fallen actúan al azar: no hacen nada, vagan o atacan a quien tengan cerca.
4|Conjurar elementales menores|Conjuración|1 minuto|27 m|1 hora|c|VS|dz|||||Aparecen elementales que obedecen tus órdenes: uno fuerte o varios débiles.
4|Conjurar seres del bosque|Conjuración|Acción|18 m|1 hora|c|VSM|dr|||||Aparecen criaturas feéricas que obedecen tus órdenes.
4|Controlar agua|Transmutación|Acción|90 m|10 minutos|c|VSM|cdz|str half|||cubo de 30 m|Provocas una inundación, separas las aguas, cambias la corriente o creas un remolino.
4|Custodia contra la muerte|Abjuración|Acción|Toque|8 horas||VS|cp|||||La primera vez que el objetivo fuera a caer a 0 de vida, se queda con 1.
4|Puerta dimensional|Conjuración|Acción|150 m|Instantáneo||V|bswz|||||Te teletransportas con un acompañante a un lugar que veas o describas.
4|Adivinación|Adivinación|Acción|Tú|Instantáneo|r|VSM|d|||||Tu dios responde con la verdad una pregunta sobre lo que ocurrirá en siete días.
4|Dominar bestia|Encantamiento|Acción|18 m|1 minuto|c|VS|ds|wis none||||Controlas a una bestia. Repite la salvación cada vez que recibe daño.
4|Fabricar|Transmutación|10 minutos|36 m|Instantáneo||VS|z|||||Conviertes materia prima en un producto terminado: árboles en un puente, lana en ropa.
4|Sabueso fiel|Conjuración|Acción|9 m|8 horas||VSM|z|||||Un perro invisible vigila, ladra a los intrusos y muerde a quien se acerque.
4|Escudo de fuego|Evocación|Acción|Tú|10 minutos||VSM|z|||||Llamas te dan resistencia al frío o al fuego y dañan a quien te golpee de cerca.
4|Libertad de movimiento|Abjuración|Acción|Toque|1 hora||VSM|bcdr|||||Nada frena ni inmoviliza al objetivo: ni terreno, ni magia, ni agarres.
4|Insecto gigante|Transmutación|Acción|9 m|10 minutos|c|VS|d|||||Ciempiés, arañas, avispas o escorpiones crecen hasta ser gigantes y te obedecen.
4|Invisibilidad mayor|Ilusión|Acción|Toque|1 minuto|c|VS|bsz|||||El objetivo es invisible aunque ataque o lance conjuros.
4|Guardián de la fe|Conjuración|Acción|9 m|8 horas||V|c|dex half|||cilindro de 3 m de radio|Un guardián espectral daña a los enemigos que se acerquen a 3 m. Desaparece tras causar 60 de daño.
4|Terreno alucinatorio|Ilusión|10 minutos|90 m|24 horas||VSM|bdwz||||cubo de 45 m|Un paisaje natural parece otro distinto a la vista, al oído y al olfato.
4|Tormenta de hielo|Evocación|Acción|90 m|Instantáneo||VSM|dsz|dex half|2d8 contundente + 4d6 frío|+1d8 contundente|cilindro de 6 m de radio|Granizo que golpea y congela la zona, y deja el suelo difícil.
4|Localizar criatura|Adivinación|Acción|Tú|1 hora|c|VSM|bcdprz|||||Sabes hacia dónde está una criatura que conozcas, hasta 300 m. El agua corriente lo bloquea.
4|Asesino fantasmal|Ilusión|Acción|36 m|1 minuto|c|VS|z|wis none|4d10 psíquico|||El objetivo ve su peor pesadilla: queda asustado y sufre daño cada turno que falle.
4|Polimorfar|Transmutación|Acción|18 m|1 hora|c|VSM|bdsz|wis none||||Conviertes a una criatura en una bestia. Usa la vida de la bestia y, al agotarla, vuelve a su forma.
4|Santuario privado|Abjuración|10 minutos|36 m|24 horas||VSM|z||||cubo de 30 m|Una zona a salvo de espías: ni sonidos, ni miradas, ni magia de adivinación.
4|Esfera elástica|Evocación|Acción|9 m|1 minuto|c|VSM|z|dex none||||Una esfera indestructible encierra al objetivo. Nada entra ni sale.
4|Cofre secreto|Conjuración|Acción|Toque|Instantáneo||VSM|z|||||Escondes un cofre en el plano etéreo y lo llamas cuando quieras.
4|Moldear la piedra|Transmutación|Acción|Toque|Instantáneo||VSM|cdz|||||Das la forma que quieras a un bloque de piedra: una puerta, un arma, un agujero.
4|Piel pétrea|Abjuración|Acción|Toque|1 hora|c|VSM|drsz|||||Resistencia al daño contundente, cortante y perforante no mágico. Gasta polvo de diamante por 100 po.
4|Muro de fuego|Evocación|Acción|36 m|1 minuto|c|VSM|dsz|dex half|5d8 fuego||línea de 18 m|Un muro de llamas quema al aparecer y a quien acabe su turno cerca de uno de sus lados o lo cruce.
5|Animar objetos|Transmutación|Acción|36 m|1 minuto|c|VS|bsz|||||Hasta diez objetos cobran vida y luchan a tus órdenes.
5|Caparazón antivida|Abjuración|Acción|Tú|1 hora|c|VS|d||||esfera de 3 m de radio|Las criaturas vivas no pueden acercarse a ti a menos de 3 m.
5|Mano arcana|Evocación|Acción|36 m|1 minuto|c|VSM|z|||||Una mano gigante golpea, empuja, agarra o te protege, a tus órdenes.
5|Despertar|Transmutación|8 horas|Toque|Instantáneo||VSM|bd|||||Un animal o una planta gana inteligencia y habla, y será tu amigo durante 30 días.
5|Nube aniquiladora|Conjuración|Acción|36 m|10 minutos|c|VS|sz|con half|5d8 veneno|+1d8|esfera de 6 m de radio|Una niebla venenosa que avanza 3 m por turno y daña a quien esté dentro.
5|Comunión|Adivinación|1 minuto|Tú|1 minuto|r|VSM|c|||||Tu dios responde tres preguntas de sí o no.
5|Comunión con la naturaleza|Adivinación|1 minuto|Tú|Instantáneo|r|VS|dr|||||Conoces el terreno a tu alrededor: criaturas, agua, edificios y presencias poderosas.
5|Cono de frío|Evocación|Acción|Tú|Instantáneo||VSM|sz|con half|8d8 frío|+1d8|cono de 18 m|Una ráfaga helada sale de tus manos. Quien muera queda como estatua de hielo.
5|Conjurar elemental|Conjuración|1 minuto|27 m|1 hora|c|VSM|dz|||||Un elemental lucha a tus órdenes. Si pierdes la concentración, se vuelve hostil.
5|Contactar con otro plano|Adivinación|1 minuto|Tú|1 minuto|r|V|wz|int ||||Una entidad responde cinco preguntas. Si fallas una salvación de Inteligencia (CD 15), 6d6 de daño psíquico y pierdes la cabeza hasta un descanso largo.
5|Contagio|Nigromancia|Acción|Toque|7 días||VS|cd|m||||Tu toque transmite una enfermedad que se asienta si el objetivo falla tres salvaciones.
5|Creación|Ilusión|1 minuto|9 m|Especial||VSM|sz|||||Creas un objeto inanimado. Dura más cuanto más corriente sea el material.
5|Disipar el mal y el bien|Abjuración|Acción|Tú|1 minuto|c|VSM|cp|cha ||||Las criaturas de otros planos te atacan con desventaja, y puedes devolver a una a su mundo o liberar a un poseído.
5|Dominar persona|Encantamiento|Acción|18 m|1 minuto|c|VS|bsz|wis ||||Controlas a un humanoide. Repite la salvación cada vez que recibe daño.
5|Sueño|Ilusión|1 minuto|Especial|8 horas||VSM|bwz|wis none||||Hablas con alguien en sus sueños, o le das una pesadilla que no le deja descansar.
5|Descarga flamígera|Evocación|Acción|18 m|Instantáneo||VSM|c|dex half|4d6 fuego + 4d6 radiante|+1d6|cilindro de 3 m de radio|Una columna de fuego divino cae del cielo.
5|Imposición|Encantamiento|1 minuto|18 m|30 días||V|bcdpz|wis none||||Das una orden que el objetivo debe cumplir durante 30 días, o sufre 5d10 de daño psíquico cada día que la desobedezca.
5|Restablecimiento mayor|Abjuración|Acción|Toque|Instantáneo||VSM|bcd|||||Quitas un nivel de cansancio, un hechizo, una petrificación, una maldición o una reducción de característica o de vida.
5|Consagrar|Evocación|24 horas|Toque|Hasta disiparlo||VSM|c|cha none|||esfera de 18 m de radio|Consagras un lugar: ciertos seres no pueden entrar y añades un efecto permanente.
5|Inmovilizar monstruo|Encantamiento|Acción|27 m|1 minuto|c|VSM|bswz|wis none||||Una criatura de cualquier tipo queda paralizada. Repite la salvación cada turno.
5|Plaga de insectos|Conjuración|Acción|90 m|10 minutos|c|VSM|cds|con half|4d10 perforante|+1d10|esfera de 6 m de radio|Una nube de langostas muerde a quien esté dentro y dificulta el paso.
5|Saber de leyendas|Adivinación|10 minutos|Tú|Instantáneo||VSM|bcz|||||Conoces las historias sobre una persona, lugar u objeto importante.
5|Curar heridas en masa|Conjuración|Acción|18 m|Instantáneo||VS|bcd||cura 3d8 + tu modificador|+1d8|esfera de 9 m de radio|Hasta seis criaturas de la zona recuperan vida.
5|Doble engañoso|Ilusión|Acción|Tú|1 hora|c|S|bz|||||Te vuelves invisible y dejas en tu lugar una copia que controlas.
5|Modificar memoria|Encantamiento|Acción|9 m|1 minuto|c|VS|bz|wis none||||Cambias, borras o creas un recuerdo de hasta diez minutos ocurrido en el último día.
5|Pasamuros|Transmutación|Acción|9 m|1 hora||VSM|z|||||Abres un pasillo temporal en una pared de madera, yeso o piedra.
5|Atadura planar|Abjuración|1 hora|18 m|24 horas||VSM|bcdz|cha none||||Un celestial, elemental, feérico o infernal queda a tu servicio.
5|Alzar a los muertos|Nigromancia|1 hora|Toque|Instantáneo||VSM|bcp|||||Resucitas a alguien muerto hace menos de diez días. Gasta un diamante de 500 po y vuelve débil.
5|Reencarnar|Transmutación|1 hora|Toque|Instantáneo||VSM|d|||||Un muerto vuelve a la vida en un cuerpo nuevo, de una raza al azar.
5|Escudriñar|Adivinación|10 minutos|Tú|10 minutos|c|VSM|bcdwz|wis none||||Ves y oyes a una criatura esté donde esté. Cuanto mejor la conozcas, más le cuesta resistirse.
5|Apariencia|Ilusión|Acción|9 m|8 horas||VS|bsz|||||Cambias el aspecto de todas las criaturas que elijas.
5|Telequinesis|Transmutación|Acción|18 m|10 minutos|c|VS|sz|||||Mueves criaturas u objetos de hasta 450 kg con la mente.
5|Vínculo telepático|Adivinación|Acción|9 m|1 hora|r|VSM|z|||||Hasta ocho criaturas se hablan con la mente a cualquier distancia.
5|Círculo de teletransporte|Conjuración|1 minuto|3 m|1 ronda||VM|bsz|||||Abres un portal a otro círculo cuya secuencia conozcas.
5|Paso entre árboles|Conjuración|Acción|Tú|1 minuto|c|VS|dr|||||Entras en un árbol y sales por otro igual a 150 m.
5|Muro de fuerza|Evocación|Acción|36 m|10 minutos|c|VSM|z|||||Una barrera invisible que nada atraviesa ni daña.
5|Muro de piedra|Evocación|Acción|36 m|10 minutos|c|VSM|dsz|||||Un muro sólido con la forma que quieras. Si mantienes la concentración hasta el final, es permanente.
6|Barrera de cuchillas|Evocación|Acción|27 m|10 minutos|c|VS|c|dex half|6d10 cortante||línea de 30 m|Un muro de hojas giratorias corta a quien lo cruce y da cobertura de tres cuartos.
6|Relámpago en cadena|Evocación|Acción|45 m|Instantáneo||VSM|sz|dex half|10d8 relámpago|un objetivo más||Un rayo hiere a un objetivo y salta a otros tres a 9 m de él.
6|Círculo de muerte|Nigromancia|Acción|45 m|Instantáneo||VSM|swz|con half|8d6 necrótico|+2d6|esfera de 18 m de radio|Una onda de energía negativa recorre una zona enorme.
6|Conjurar feérico|Conjuración|1 minuto|27 m|1 hora|c|VS|dw|||||Un ser feérico o un espíritu animal lucha a tus órdenes. Si pierdes la concentración, se vuelve hostil.
6|Contingencia|Evocación|10 minutos|Tú|10 días||VSM|z|||||Guardas un conjuro que se lanzará solo cuando ocurra lo que decidas.
6|Crear muertos vivientes|Nigromancia|1 minuto|3 m|Instantáneo||VSM|cwz|||||Hasta tres cadáveres se levantan como necrófagos a tus órdenes. Solo se lanza de noche.
6|Desintegrar|Transmutación|Acción|18 m|Instantáneo||VSM|sz|dex none|10d6+40 fuerza|||Un rayo verde. Si el objetivo cae a 0 de vida, se convierte en polvo. También deshace objetos y muros mágicos.
6|Mal de ojo|Nigromancia|Acción|Tú|1 minuto|c|VS|bswz|wis none||||Cada turno, tu mirada duerme, aterra o enferma a una criatura a 18 m.
6|Encontrar el camino|Adivinación|1 minuto|Tú|24 horas|c|VSM|bcd|||||Conoces la ruta más corta a un lugar que hayas visto.
6|De la carne a la piedra|Transmutación|Acción|18 m|1 minuto|c|VSM|wz|con none||||El objetivo queda apresado y, si falla tres salvaciones, petrificado.
6|Prohibición|Abjuración|10 minutos|Toque|24 horas|r|VSM|c|||||Nadie puede teletransportarse a la zona, y ciertas criaturas sufren daño al pisarla.
6|Esfera congelante|Evocación|Acción|90 m|Instantáneo||VSM|z|con half|10d6 frío||esfera de 18 m de radio|Una bola helada que estalla donde digas, o que guardas para lanzarla después.
6|Globo de invulnerabilidad|Abjuración|Acción|Tú|1 minuto|c|VSM|sz||||esfera de 3 m de radio|Los conjuros de nivel 5 o menor lanzados desde fuera no te afectan.
6|Guardas y custodias|Abjuración|10 minutos|Toque|24 horas||VSM|bz|||||Proteges un edificio con niebla, puertas cerradas, telarañas y pasillos confusos.
6|Dañar|Nigromancia|Acción|18 m|Instantáneo||VS|c|con half|14d6 necrótico|||Una enfermedad violenta golpea al objetivo. No puede dejarlo por debajo de 1 de vida.
6|Sanar|Evocación|Acción|18 m|Instantáneo||VS|cd|||||Cura 70 puntos de vida y quita ceguera, sordera y enfermedades.
6|Banquete de héroes|Conjuración|10 minutos|9 m|Instantáneo||VSM|cd|||||Un festín para doce: inmunes al veneno y al miedo, ventaja en Sabiduría y 2d10 más de vida durante un día.
6|Invocación instantánea|Conjuración|1 minuto|Toque|Hasta disiparlo|r|VSM|z|||||Marcas un objeto y aparece en tu mano cuando lo llamas.
6|Danza irresistible|Encantamiento|Acción|9 m|1 minuto|c|V|bz|||||El objetivo baila sin parar: desventaja en ataques y Destreza, y le atacan con ventaja. Puede gastar su acción en salvar con Sabiduría.
6|Recipiente mágico|Nigromancia|1 minuto|Tú|Hasta disiparlo||VSM|z|cha ||||Tu alma sale del cuerpo y puede poseer a humanoides cercanos.
6|Sugestión en masa|Encantamiento|Acción|18 m|24 horas||VM|bswz|wis none||||Propones algo razonable y hasta doce criaturas lo hacen, sin que tengas que concentrarte.
6|Mover la tierra|Transmutación|Acción|36 m|2 horas|c|VSM|dsz||||cuadrado de 12 m|Cambias el terreno: colinas, zanjas, muros de tierra.
6|Aliado planar|Conjuración|10 minutos|18 m|Instantáneo||VS|c|||||Pides ayuda a un ser de otro plano. Suele querer algo a cambio.
6|Ilusión programada|Ilusión|Acción|36 m|Hasta disiparlo||VSM|bz||||cubo de 9 m|Una escena ilusoria de hasta cinco minutos que empieza cuando ocurre lo que decidas.
6|Rayo de sol|Evocación|Acción|Tú|1 minuto|c|VSM|dsz|con half|6d8 radiante||línea de 18 m|Un haz de luz daña y ciega a quien falle. Puedes lanzar otro en cada turno con tu acción.
6|Transporte vegetal|Conjuración|Acción|3 m|1 ronda||VS|d|||||Una planta grande se convierte en puerta hacia otra que conozcas.
6|Visión veraz|Adivinación|Acción|Toque|1 hora||VSM|bcswz|||||El objetivo ve las cosas como son: en la oscuridad, invisibles, ilusiones y formas falsas.
6|Muro de hielo|Evocación|Acción|36 m|10 minutos|c|VSM|z|dex half|10d6 frío|+2d6||Un muro que daña al aparecer. Al romperlo queda aire helado que también daña.
6|Muro de espinas|Conjuración|Acción|36 m|10 minutos|c|VSM|d|dex half|7d8 perforante|+1d8|línea de 18 m|Un muro de zarzas que daña al aparecer y al cruzarlo, y apenas deja avanzar.
6|Caminar con el viento|Transmutación|1 minuto|9 m|8 horas||VSM|d|||||Tú y hasta diez criaturas os volvéis nubes que vuelan a 90 m por turno.
6|Palabra de regreso|Conjuración|Acción|1,5 m|Instantáneo||V|c|||||Tú y hasta cinco criaturas volvéis al instante a un santuario que hayas preparado.
7|Espada arcana|Evocación|Acción|18 m|1 minuto|c|VSM|bz|m|3d10 fuerza|||Una espada de fuerza flota y ataca cada turno con tu acción adicional.
7|Conjurar celestial|Conjuración|1 minuto|27 m|1 hora|c|VS|c|||||Un celestial acude y obedece tus órdenes.
7|Bola de fuego retardada|Evocación|Acción|45 m|1 minuto|c|VSM|sz|dex half|12d6 fuego|+1d6|esfera de 6 m de radio|Una cuenta luminosa que estalla cuando quieras. Suma 1d6 por cada turno que esperes.
7|Palabra divina|Evocación|Acción adicional|9 m|Instantáneo||V|c|cha none||||Según la vida que les quede, los enemigos quedan sordos, ciegos, aturdidos o muertos. Los seres de otros planos vuelven al suyo.
7|Etereidad|Transmutación|Acción|Tú|8 horas||VS|bcswz|||||Entras en el plano etéreo: te mueves sin que te vean y atraviesas paredes.
7|Dedo de la muerte|Nigromancia|Acción|18 m|Instantáneo||VS|swz|con half|7d8+30 necrótico|||Energía negativa contra una criatura. Un humanoide que muera así se levanta como zombi a tus órdenes.
7|Tormenta de fuego|Evocación|Acción|45 m|Instantáneo||VS|cds|dex half|7d10 fuego||diez cubos de 3 m|Llamas en hasta diez cubos de 3 m que colocas como quieras.
7|Jaula de fuerza|Evocación|Acción|30 m|1 hora||VSM|bwz||||cubo de 6 m|Una prisión invisible, con barrotes o maciza. No se rompe, y teletransportarse fuera exige salvar con Carisma.
7|Mansión magnífica|Conjuración|1 minuto|90 m|24 horas||VSM|bz|||||Abres la puerta a una mansión en otro plano, con comida y criados.
7|Espejismo arcano|Ilusión|10 minutos|Lo que veas|10 días||VS|bdz|||||Un terreno de hasta 1,5 km parece y se siente como otro.
7|Desplazamiento entre planos|Conjuración|Acción|Toque|Instantáneo||VSM|cdswz|m||||Tú y hasta ocho criaturas viajáis a otro plano, o envías allí a un enemigo.
7|Rociada prismática|Evocación|Acción|Tú|Instantáneo||VS|sz|dex |||cono de 18 m|Ocho rayos de colores: cada afectado tira 1d8 para saber cuál le toca, desde fuego hasta petrificación.
7|Proyectar imagen|Ilusión|Acción|750 km|24 horas|c|VSM|bz|||||Una copia ilusoria tuya aparece en un lugar que conozcas y hablas a través de ella.
7|Regenerar|Transmutación|1 minuto|Toque|1 hora||VSM|bcd||cura 4d8+15|||Cura al momento, y después 1 punto de vida por turno. Los miembros perdidos vuelven a crecer.
7|Resurrección|Nigromancia|1 hora|Toque|Instantáneo||VSM|bc|||||Resucitas a alguien muerto hace menos de un siglo, con toda su vida. Gasta un diamante de 1.000 po.
7|Invertir la gravedad|Transmutación|Acción|30 m|1 minuto|c|VSM|dsz|dex |||cilindro de 15 m de radio|Todo lo que hay en la zona cae hacia arriba. Con Destreza puedes agarrarte.
7|Recluir|Transmutación|Acción|Toque|Hasta disiparlo||VSM|z|||||Ocultas a una criatura u objeto: invisible, indetectable y, si es criatura, en suspenso.
7|Simulacro|Ilusión|12 horas|Toque|Hasta disiparlo||VSM|z|||||Una copia de hielo y nieve de una criatura, con la mitad de su vida, que te obedece.
7|Símbolo|Abjuración|1 minuto|Toque|Hasta disiparlo||VSM|bcz|||||Una trampa poderosa: muerte, dolor, miedo, sueño, locura, discordia, aturdimiento o desesperanza.
7|Teletransporte|Conjuración|Acción|3 m|Instantáneo||V|bsz|||||Tú y hasta ocho criaturas viajáis al instante. Cuanto menos conozcas el lugar, mayor es el riesgo.
8|Formas animales|Transmutación|Acción|9 m|24 horas|c|VS|d|||||Conviertes a tus aliados en bestias y puedes cambiarles la forma cada turno.
8|Campo antimagia|Abjuración|Acción|Tú|1 hora|c|VSM|cz||||esfera de 3 m de radio|A tu alrededor no funciona ninguna magia: ni conjuros ni objetos.
8|Antipatía o simpatía|Encantamiento|1 hora|18 m|10 días||VSM|dz|||||Un objeto o lugar atrae o repele a un tipo de criatura.
8|Clon|Nigromancia|1 hora|Toque|Instantáneo||VSM|z|||||Un cuerpo de reserva al que irá tu alma si mueres. Tarda 120 días en crecer.
8|Controlar el clima|Transmutación|10 minutos|Tú|8 horas|c|VSM|cdz|||||Cambias el tiempo en 7,5 km a la redonda.
8|Semiplano|Conjuración|Acción|18 m|1 hora||S|wz|||||Una puerta lleva a una habitación vacía en otro plano.
8|Dominar monstruo|Encantamiento|Acción|18 m|1 hora|c|VS|bswz|wis none||||Controlas a cualquier criatura. Repite la salvación cada vez que recibe daño.
8|Terremoto|Evocación|Acción|150 m|1 minuto|c|VSM|cds||||círculo de 30 m de radio|El suelo tiembla: derriba, abre grietas y hunde edificios.
8|Debilidad mental|Encantamiento|Acción|45 m|Instantáneo||VSM|bdwz|int |4d6 psíquico|||Daño psíquico y, si falla, Inteligencia y Carisma pasan a 1. Vuelve a salvar cada 30 días.
8|Labia|Transmutación|Acción|Tú|1 hora||V|bw|||||En las pruebas de Carisma puedes cambiar tu tirada por un 15. La magia siempre cree que dices la verdad.
8|Aura sagrada|Abjuración|Acción|Tú|1 minuto|c|VSM|c||||esfera de 9 m de radio|Los elegidos salvan con ventaja y se les ataca con desventaja. Los infernales y muertos vivientes que golpeen pueden quedar cegados.
8|Nube incendiaria|Conjuración|Acción|45 m|1 minuto|c|VS|sz|dex half|10d8 fuego||esfera de 6 m de radio|Una nube de brasas que avanza 3 m por turno y quema a quien esté dentro.
8|Laberinto|Conjuración|Acción|18 m|10 minutos|c|VS|z|||||El objetivo queda atrapado en un laberinto. Sale con una prueba de Inteligencia CD 20.
8|Mente en blanco|Abjuración|Acción|Toque|24 horas||VS|bz|||||Inmune al daño psíquico, a leerle la mente, a la adivinación y a ser hechizado.
8|Palabra de poder: aturdir|Encantamiento|Acción|18 m|Instantáneo||V|bswz|||||Aturdes a una criatura que tenga 150 puntos de vida o menos. Salva con Constitución cada turno.
8|Estallido solar|Evocación|Acción|45 m|Instantáneo||VSM|dsz|con half|12d6 radiante||cilindro de 18 m de radio|Una luz cegadora daña y ciega a quien falle.
9|Proyección astral|Nigromancia|1 hora|3 m|Especial||VSM|cwz|||||Tú y hasta ocho criaturas viajáis al plano astral mientras vuestros cuerpos esperan.
9|Presciencia|Adivinación|1 minuto|Toque|8 horas||VSM|bdwz|||||El objetivo no puede ser sorprendido, tiene ventaja en todo y se le ataca con desventaja.
9|Portal|Conjuración|Acción|18 m|1 minuto|c|VSM|csz|||||Abres un portal a otro plano, o traes a un ser cuyo nombre conozcas.
9|Encarcelamiento|Abjuración|1 minuto|9 m|Hasta disiparlo||VSM|wz|wis none||||Encierras a una criatura para siempre: enterrada, encadenada, dormida o en una gema.
9|Sanar en masa|Conjuración|Acción|18 m|Instantáneo||VS|c|||||Repartes 700 puntos de vida entre quienes quieras y curas enfermedades, ceguera y sordera.
9|Lluvia de meteoritos|Evocación|Acción|1,5 km|Instantáneo||VS|sz|dex half|20d6 fuego + 20d6 contundente||esfera de 12 m de radio|Cuatro meteoritos caen en los puntos que elijas.
9|Palabra de poder: matar|Encantamiento|Acción|18 m|Instantáneo||V|bswz|||||Una criatura con 100 puntos de vida o menos muere al instante.
9|Muro prismático|Abjuración|Acción|18 m|10 minutos||VS|z||||línea de 27 m|Un muro de siete capas de colores, cada una con su efecto. Se destruyen una a una.
9|Cambio de forma|Transmutación|Acción|Tú|1 hora|c|VSM|dz|||||Te conviertes en otra criatura de tu nivel o menor y puedes cambiar de forma cada turno.
9|Tormenta de la venganza|Conjuración|Acción|Lo que veas|1 minuto|c|VS|d|con none|2d6 trueno||círculo de 108 m de radio|Una tormenta que empeora cada turno: truenos, ácido, rayos, granizo y vendaval.
9|Detener el tiempo|Transmutación|Acción|Tú|Instantáneo||V|sz|||||Juegas de 1d4+1 turnos seguidos mientras los demás están quietos. Acaba si afectas a otro.
9|Polimorfar verdadero|Transmutación|Acción|9 m|1 hora|c|VSM|bwz|||||Conviertes una criatura en otra, en un objeto, o al revés. Si te concentras la hora entera, dura hasta que se disipe.
9|Resurrección verdadera|Nigromancia|1 hora|Toque|Instantáneo||VSM|cd|||||Resucitas a alguien muerto hace menos de 200 años, aunque no quede cuerpo. Gasta diamantes por 25.000 po.
9|Horror extraño|Ilusión|Acción|36 m|1 minuto|c|VS|z|wis none|4d10 psíquico||esfera de 9 m de radio|Cada enemigo ve sus peores miedos: queda asustado y sufre 4d10 de daño psíquico cada turno que falle.
9|Deseo|Conjuración|Acción|Tú|Instantáneo||V|sz|||||El conjuro más poderoso: copia cualquiera de nivel 8 o menor sin requisitos, o pides algo más con riesgo.`;
export interface SpellInfo { level: number; name: string; school: string; time: string; range: string; duration: string; conc: boolean; ritual: boolean; comp: string; classes: string; hit: string; damage: string; up: string; area: string; text: string; }
export const SPELLS: SpellInfo[] = T.trim().split('\n').map((l) => { const [level, name, school, time, range, duration, f, comp, classes, hit, damage, up, area, text] = l.split('|'); return { level: +level, name, school, time, range, duration, conc: f.includes('c'), ritual: f.includes('r'), comp, classes, hit, damage, up, area, text }; });
