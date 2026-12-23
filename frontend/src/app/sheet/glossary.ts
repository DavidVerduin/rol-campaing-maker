/** Chuleta de reglas en palabras propias (basada en el SRD 5.1, CC-BY-4.0). */
export const GLOSSARY: { group: string; items: { n: string; d: string }[] }[] = [
  { group: 'En tu turno', items: [
    { n: 'Qué puedo hacer', d: 'Moverte hasta tu velocidad, una acción y, si algo te la da, una acción adicional. Fuera de tu turno tienes una reacción por ronda.' },
    { n: 'Atacar', d: 'Tira 1d20 + tu bono. Si igualas o superas la CA del objetivo, aciertas y tiras el daño. Con un 20 natural es crítico: doblas los dados de daño.' },
    { n: 'Lanzar un conjuro', d: 'Gasta un espacio de su nivel (los trucos no gastan). Si pide salvación, el objetivo tira contra tu CD.' },
    { n: 'Correr', d: 'Usas la acción para moverte otra vez tu velocidad.' }, { n: 'Destrabarse', d: 'Usas la acción y tu movimiento no provoca ataques de oportunidad este turno.' },
    { n: 'Esquivar', d: 'Hasta tu próximo turno te atacan con desventaja y tienes ventaja en salvaciones de Destreza.' }, { n: 'Ayudar', d: 'Un aliado tiene ventaja en su próxima prueba o en su ataque contra un enemigo que esté a 1,5 m de ti.' },
    { n: 'Esconderse', d: 'Tira Sigilo. Necesitas estar fuera de la vista.' }, { n: 'Preparar una acción', d: 'Dices qué harás y con qué señal. Cuando ocurra, usas tu reacción para hacerlo.' },
    { n: 'Agarrar o empujar', d: 'En lugar de un ataque: tu Atletismo contra el Atletismo o las Acrobacias del objetivo.' }, { n: 'Usar un objeto', d: 'Beber o dar una poción cuesta la acción. Abrir una puerta o desenvainar una vez por turno es gratis.' } ] },
  { group: 'Conceptos', items: [
    { n: 'Ventaja y desventaja', d: 'Tiras dos d20 y te quedas con el mayor (ventaja) o el menor (desventaja). Si tienes las dos, se anulan.' }, { n: 'Prueba de habilidad', d: '1d20 + el número de la habilidad. El DM decide la dificultad: 10 fácil, 15 media, 20 difícil.' },
    { n: 'Salvación', d: '1d20 + tu bono para resistir algo. Si igualas o superas la CD, te libras o recibes menos.' }, { n: 'Ataque de oportunidad', d: 'Si un enemigo sale de tu alcance sin destrabarse, puedes gastar tu reacción en atacarle.' },
    { n: 'Cobertura', d: 'Media: +2 a CA y salvaciones de Destreza. Tres cuartos: +5. Total: no te pueden apuntar.' }, { n: 'Concentración', d: 'Solo un conjuro a la vez. Si recibes daño, salvación de Constitución CD 10 (o la mitad del daño, si es mayor).' },
    { n: 'A 0 de vida', d: 'Caes inconsciente. En cada turno tiras 1d20: 10 o más es éxito. Con 3 éxitos te estabilizas; con 3 fallos mueres. Un 20 te levanta con 1 PG; un 1 cuenta como dos fallos.' },
    { n: 'Descanso corto', d: 'Una hora. Puedes gastar dados de golpe: tira el dado + Constitución y recupera esa vida.' }, { n: 'Descanso largo', d: 'Ocho horas. Recuperas toda la vida, los espacios de conjuro y la mitad de los dados de golpe.' }, { n: 'Inspiración', d: 'Te la da el DM. Gástala para tener ventaja en una tirada.' } ] },
  { group: 'Estados', items: [
    { n: 'Agarrado', d: 'Tu velocidad es 0. Escapas con la acción: Atletismo o Acrobacias.' }, { n: 'Apresado', d: 'Velocidad 0. Atacas con desventaja y te atacan con ventaja. Desventaja en salvaciones de Destreza.' }, { n: 'Asustado', d: 'Desventaja en ataques y pruebas mientras veas la causa. No puedes acercarte a ella.' },
    { n: 'Aturdido', d: 'No puedes actuar ni moverte y apenas hablas. Fallas salvaciones de Fuerza y Destreza. Te atacan con ventaja.' }, { n: 'Cansancio', d: 'Por niveles: 1 desventaja en pruebas, 2 mitad de velocidad, 3 desventaja en ataques y salvaciones, 4 mitad de vida máxima, 5 velocidad 0, 6 muerte. Un descanso largo quita uno.' },
    { n: 'Cegado', d: 'No ves y fallas lo que dependa de la vista. Atacas con desventaja y te atacan con ventaja.' }, { n: 'Derribado', d: 'Solo te arrastras. Atacas con desventaja. De cerca te atacan con ventaja; de lejos, con desventaja. Levantarte cuesta media velocidad.' }, { n: 'Ensordecido', d: 'No oyes y fallas lo que dependa del oído.' },
    { n: 'Envenenado', d: 'Desventaja en ataques y pruebas de característica.' }, { n: 'Hechizado', d: 'No puedes atacar a quien te hechizó, y tiene ventaja para tratar contigo.' }, { n: 'Incapacitado', d: 'No puedes hacer acciones ni reacciones.' },
    { n: 'Inconsciente', d: 'Caes y sueltas lo que llevas. Fallas salvaciones de Fuerza y Destreza. Te atacan con ventaja, y a 1,5 m cada acierto es crítico.' }, { n: 'Invisible', d: 'No te ven sin magia. Atacas con ventaja y te atacan con desventaja.' }, { n: 'Paralizado', d: 'No puedes actuar, moverte ni hablar. Fallas salvaciones de Fuerza y Destreza. A 1,5 m cada acierto es crítico.' },
    { n: 'Petrificado', d: 'Eres de piedra: incapacitado, resistente a todo el daño e inmune a veneno y enfermedad.' } ] },
];
export const define = (n: string) => GLOSSARY.flatMap((g) => g.items).find((i) => i.n === n)?.d ?? '';
