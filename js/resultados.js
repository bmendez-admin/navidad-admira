async function mostrarResultados(categoriaId) {
  const panel = document.getElementById('panel-resultados');
  if (!panel) {
    return;
  }
  vaciar(panel);
  panel.appendChild(crearElemento('div', { clase: 'resultados__esqueleto', atributos: { 'aria-hidden': 'true' } }, [
    crearElemento('span', { clase: 'esqueleto-cat esqueleto-cat--bloque' }),
    crearElemento('span', { clase: 'esqueleto-cat esqueleto-cat--bloque' })
  ]));
  try {
    const datos = await llamarApi('resultados', { categoriaId }, { conSesion: true });
    if (categoriaId !== categoriaActivaId || !panel.isConnected) {
      return;
    }
    vaciar(panel);
    panel.appendChild(renderizarResultados(datos));
  } catch (error) {
    if (categoriaId !== categoriaActivaId || !panel.isConnected) {
      return;
    }
    vaciar(panel);
    const reintentar = crearElemento('button', { clase: 'boton boton--secundario boton--chico', texto: 'Reintentar', atributos: { type: 'button' } });
    reintentar.addEventListener('click', () => mostrarResultados(categoriaId));
    panel.appendChild(crearElemento('div', { clase: 'vacio-cat' }, [
      crearElemento('span', { clase: 'vacio-cat__icono vacio-cat__icono--alerta' }, [crearIcono('alerta')]),
      crearElemento('p', { clase: 'vacio-cat__texto', texto: error.message, atributos: { role: 'alert' } }),
      reintentar
    ]));
  }
}

function renderizarResultados(datos) {
  const bloque = crearElemento('div', { clase: 'resultados-cat' });
  if (datos.categoria.estado !== 'cerrada') {
    bloque.appendChild(crearElemento('p', { clase: 'nota-cat' }, [
      crearIcono('candado'),
      crearElemento('span', { texto: 'Resultados parciales: solo los ves tú como administrador.' })
    ]));
  }
  bloque.appendChild(crearElemento('div', { clase: 'resultados__resumen' }, [
    renderizarParticipacion(datos.participacion),
    renderizarEstadoGanadora(datos)
  ]));
  if (datos.ranking.length > 0) {
    bloque.appendChild(renderizarRanking(datos));
  }
  return bloque;
}

function renderizarParticipacion(participacion) {
  const porcentaje = participacion.total > 0 ? Math.round((participacion.votaron / participacion.total) * 100) : 0;
  const barra = crearElemento('div', { clase: 'barra-cat', atributos: { role: 'presentation' } }, [
    crearElemento('span', { clase: 'barra-cat__relleno' })
  ]);
  barra.style.setProperty('--avance', porcentaje + '%');
  return crearElemento('article', { clase: 'resultado-tarjeta' }, [
    crearElemento('p', { clase: 'resultado-tarjeta__etiqueta', texto: 'Participación' }),
    crearElemento('p', { clase: 'resultado-tarjeta__valor', texto: participacion.votaron + ' de ' + participacion.total }),
    barra,
    crearElemento('p', { clase: 'resultado-tarjeta__nota', texto: porcentaje + '% de las personas ya votó' })
  ]);
}

function renderizarEstadoGanadora(datos) {
  const ganadora = datos.ganadora;
  const cerrada = datos.categoria.estado === 'cerrada';
  const titulo = (id) => {
    const item = datos.ranking.find((registro) => registro.propuestaId === id);
    return item ? item.titulo : '';
  };
  let etiqueta = cerrada ? 'Ganadora' : 'Va ganando';
  let valor = 'Aún no hay votos';
  let nota = '';
  if (ganadora.estado === 'definida') {
    valor = titulo(ganadora.ganadoraId);
  } else if (ganadora.estado === 'empate') {
    etiqueta = 'Empate';
    valor = ganadora.empatadas.map(titulo).join(' · ');
    nota = cerrada ? 'Pendiente de decisión del administrador.' : 'Empate por ahora.';
  }
  const tarjeta = crearElemento('article', { clase: 'resultado-tarjeta resultado-tarjeta--destacada' }, [
    crearElemento('p', { clase: 'resultado-tarjeta__etiqueta', texto: etiqueta }),
    crearElemento('p', { clase: 'resultado-tarjeta__valor', texto: valor })
  ]);
  if (nota) {
    tarjeta.appendChild(crearElemento('p', { clase: 'resultado-tarjeta__nota', texto: nota }));
  }
  return tarjeta;
}

function renderizarRanking(datos) {
  const maximo = Math.max(1, ...datos.ranking.map((item) => item.puntos));
  const puedeDesempatar = esAdminSesion() && datos.categoria.estado === 'cerrada' && datos.ganadora.estado === 'empate';
  const lista = crearElemento('ol', { clase: 'ranking-cat' });
  datos.ranking.forEach((item, indice) => {
    const fila = crearElemento('li', { clase: 'ranking-cat__item' + (item.propuestaId === datos.ganadora.ganadoraId ? ' ranking-cat__item--ganadora' : '') });
    const detalle = formatearConteo(item.puntos, 'punto', 'puntos') + ' · ' + formatearConteo(item.votantes, 'voto', 'votos') + (item.autor ? ' · ' + item.autor : '');
    const barra = crearElemento('div', { clase: 'barra-cat', atributos: { role: 'presentation' } }, [
      crearElemento('span', { clase: 'barra-cat__relleno' })
    ]);
    barra.style.setProperty('--avance', Math.round((item.puntos / maximo) * 100) + '%');
    fila.appendChild(crearElemento('span', { clase: 'ranking-cat__posicion', texto: String(indice + 1) }));
    fila.appendChild(crearElemento('div', { clase: 'ranking-cat__texto' }, [
      crearElemento('strong', { texto: item.titulo }),
      crearElemento('span', { texto: detalle }),
      barra
    ]));
    const acciones = crearElemento('div', { clase: 'ranking-cat__acciones' });
    if (esAdminSesion() && Array.isArray(item.votos)) {
      const detalles = crearElemento('button', {
        clase: 'boton boton--secundario boton--chico',
        atributos: { type: 'button', 'aria-label': 'Ver quién votó por ' + item.titulo }
      }, [crearIcono('ojo'), crearElemento('span', { texto: 'Detalles' })]);
      detalles.addEventListener('click', () => abrirDetalleVotos(item, datos.categoria));
      acciones.appendChild(detalles);
    }
    if (puedeDesempatar && datos.ganadora.empatadas.indexOf(item.propuestaId) !== -1) {
      const boton = crearElemento('button', { clase: 'boton boton--chico', texto: 'Elegir como ganadora', atributos: { type: 'button' } });
      boton.addEventListener('click', () => elegirGanadora(item.propuestaId));
      acciones.appendChild(boton);
    }
    if (acciones.childNodes.length > 0) {
      fila.appendChild(acciones);
    }
    lista.appendChild(fila);
  });
  return lista;
}

let detalleVotosAbierto = null;

function abrirDetalleVotos(item, categoria) {
  if (detalleVotosAbierto) {
    return;
  }
  const modal = crearModal('modal--detalle', 'titulo-detalle-votos');
  detalleVotosAbierto = { modal };
  modal.addEventListener('close', () => {
    detalleVotosAbierto = null;
  });
  modal.appendChild(construirDetalleVotos(item, categoria));
  abrirModal(modal);
  const cerrar = modal.querySelector('.detalle__icono-boton');
  if (cerrar) {
    cerrar.focus();
  }
}

function construirDetalleVotos(item, categoria) {
  const vista = configuracionVista(categoria.id);
  const cerrar = crearBotonIcono('cerrar', 'Cerrar');
  cerrar.addEventListener('click', () => detalleVotosAbierto.modal.close());
  const resumen = crearElemento('ul', { clase: 'detalle__meta' }, [
    crearFilaMeta('tendencia', formatearConteo(item.puntos, 'punto', 'puntos') + ' · ' + formatearConteo(item.votantes, 'voto', 'votos'))
  ]);
  const cabecera = crearElemento('header', { clase: 'votos-detalle__cabecera' }, [
    crearElemento('div', { clase: 'detalle__barra' }, [
      crearElemento('p', { clase: 'detalle__categoria' }, [
        crearIcono(vista.icono),
        crearElemento('span', { texto: categoria.nombre })
      ]),
      crearElemento('div', { clase: 'detalle__herramientas' }, [cerrar])
    ]),
    crearElemento('h2', { clase: 'detalle__titulo', texto: item.titulo, atributos: { id: 'titulo-detalle-votos' } }),
    resumen
  ]);
  const cuerpo = crearElemento('div', { clase: 'votos-detalle__cuerpo' }, [
    crearElemento('h3', { clase: 'votos-detalle__subtitulo', texto: 'Propuesta por' }),
    construirAutorVotos(item),
    crearElemento('h3', { clase: 'votos-detalle__subtitulo', texto: 'Votaron por esta propuesta (' + item.votos.length + ')' }),
    construirListaVotantes(item.votos)
  ]);
  return crearElemento('div', { clase: 'votos-detalle' }, [cabecera, cuerpo]);
}

function construirAutorVotos(item) {
  const tarjeta = crearElemento('div', { clase: 'votos-detalle__autor' }, [
    crearInsigniaIniciales(item.autor),
    crearElemento('div', { clase: 'votos-detalle__texto' }, [
      crearElemento('strong', { texto: item.autor || 'Persona desconocida' })
    ])
  ]);
  if (item.anonima) {
    tarjeta.appendChild(crearChip('chip--suave', 'ojo-oculto', 'Anónima para el equipo', 'Solo los administradores ven quién la propuso.'));
  }
  return tarjeta;
}

function construirListaVotantes(votos) {
  if (votos.length === 0) {
    return crearElemento('p', { clase: 'votos-detalle__vacio', texto: 'Aún nadie ha votado por esta propuesta.' });
  }
  const lista = crearElemento('ul', { clase: 'votos-detalle__lista' });
  votos.forEach((voto) => lista.appendChild(construirFilaVotante(voto)));
  return lista;
}

function construirFilaVotante(voto) {
  const nivel = NIVELES.find((item) => item.valor === voto.nivel);
  const fila = crearElemento('li', { clase: 'votos-detalle__fila' }, [
    crearInsigniaIniciales(voto.nombre),
    crearElemento('div', { clase: 'votos-detalle__texto' }, [
      crearElemento('strong', { texto: voto.nombre || 'Persona desconocida' }),
      crearElemento('time', {
        texto: fechaRelativa(voto.fecha),
        atributos: { datetime: voto.fecha, title: fechaCompleta(voto.fecha) }
      })
    ])
  ]);
  if (nivel) {
    fila.appendChild(crearChip('chip--nivel ' + nivel.tono, 'estrella', nivel.nombre, formatearConteo(nivel.valor, 'punto', 'puntos')));
  }
  return fila;
}