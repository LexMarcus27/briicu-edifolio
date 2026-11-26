/* Datos del edificio.
   Por ahora están fijos aquí. Cuando exista la base de datos, este archivo
   se reemplaza por una llamada a la API que devuelva la misma estructura.
   Fechas en formato ISO (AAAA-MM-DD). Estados: 'u' urgente, 'r' revisar, 'b' bien. */
window.EDIFOLIO_DATOS = {
  edificio: {
    nombre: 'Edificio Los Cedros',
    apartamentos: 60,
    ciudad: 'Bogotá',
    administracion: 'Sofía Ramírez',
    diagnostico: { fecha: '2026-08-18', firma: 'la ingeniera de BRIICU' },
    asamblea: { fecha: '2026-12-12', tipo: 'Asamblea ordinaria' },
    consejeros: 5,
    fondoImprevistos: 11200000,
    presupuestoAnual: 480000000
  },

  activos: [
    { id: 'asc', nombre: 'Ascensor', zona: 'Torre única · 8 paradas', estado: 'u',
      ultima: '2026-03-14', proximo: 'Ajuste de frenos', mantenimiento: '2026-12-14',
      responsable: 'Proveedor de ascensores',
      hallazgos: ['Frenos con desgaste: requieren ajuste', 'Certificado de inspección vence el 20 ene. 2027', 'Cabina y puertas en buen estado'],
      datos: [['Capacidad', '8 personas'], ['Instalado', '2009'], ['Próximo mantenimiento', '14 dic. 2026']] },
    { id: 'bom', nombre: 'Equipo de bombeo', zona: 'Cuarto de bombas · sótano', estado: 'r',
      ultima: '2026-06-02', proximo: '8 dic. 2026', mantenimiento: '2026-12-08',
      responsable: 'Proveedor de bombas',
      hallazgos: ['Sello mecánico con goteo leve', 'Presión estable en pisos altos'],
      datos: [['Bombas', '2 en alternancia'], ['Tanque de reserva', '40 m³'], ['Próximo mantenimiento', '8 dic. 2026']] },
    { id: 'fac', nombre: 'Fachada', zona: 'Cuatro costados', estado: 'r',
      ultima: '2023-08-10', proximo: 'Por programar',
      responsable: 'Contratista de fachadas',
      hallazgos: ['Juntas abiertas en el costado norte', 'Sin fisuras visibles en la inspección visual'],
      datos: [['Material', 'Ladrillo a la vista'], ['Altura', '9 pisos'], ['Último lavado', '10 ago. 2023']] },
    { id: 'tan', nombre: 'Tanque de agua', zona: 'Cubierta', estado: 'b',
      ultima: '2026-10-05', proximo: '5 abr. 2027', mantenimiento: '2027-04-05',
      responsable: 'Empresa de lavado',
      hallazgos: ['Lavado y desinfección al día'],
      datos: [['Capacidad', '20 m³'], ['Frecuencia', 'Cada 6 meses'], ['Próximo lavado', '5 abr. 2027']] },
    { id: 'inc', nombre: 'Red contra incendios', zona: 'Escaleras y sótano', estado: 'b',
      ultima: '2026-07-18', proximo: '18 jul. 2027', mantenimiento: '2027-07-18',
      responsable: 'Proveedor de extintores',
      hallazgos: ['Extintores recargados', 'Gabinetes completos'],
      datos: [['Extintores', '12'], ['Gabinetes', '9'], ['Próxima recarga', '18 jul. 2027']] },
    { id: 'ele', nombre: 'Planta eléctrica', zona: 'Sótano', estado: 'b',
      ultima: '2026-09-01', proximo: '1 mar. 2027', mantenimiento: '2027-03-01',
      responsable: 'Proveedor eléctrico',
      hallazgos: ['Prueba de carga sin novedad'],
      datos: [['Potencia', '60 kVA'], ['Autonomía', '8 horas'], ['Próxima prueba', '1 mar. 2027']] },
    { id: 'par', nombre: 'Puerta del parqueadero', zona: 'Acceso vehicular', estado: 'b',
      ultima: '2026-10-20', proximo: '20 ene. 2027', mantenimiento: '2027-01-20',
      responsable: 'Proveedor de puertas',
      hallazgos: ['Motor y sensores funcionando'],
      datos: [['Tipo', 'Corrediza motorizada'], ['Frecuencia', 'Trimestral'], ['Próximo mantenimiento', '20 ene. 2027']] },
    { id: 'cub', nombre: 'Cubierta', zona: 'Terraza', estado: 'b',
      ultima: '2026-08-18', proximo: 'Ago. 2027',
      responsable: 'BRIICU',
      hallazgos: ['Impermeabilización sin filtraciones'],
      datos: [['Área', '420 m²'], ['Impermeabilizada', '2021'], ['Próxima revisión', 'Ago. 2027']] }
  ],

  /* Intervenciones documentadas. verificado=false → el soporte está pendiente. */
  historial: [
    { fecha: '2026-10-20', activo: 'par', tipo: 'Mantenimiento preventivo', responsable: 'Proveedor de puertas', soporte: 'Informe de servicio', verificado: true },
    { fecha: '2026-10-05', activo: 'tan', tipo: 'Lavado y desinfección', responsable: 'Empresa de lavado', soporte: 'Certificado de lavado', verificado: true },
    { fecha: '2026-09-01', activo: 'ele', tipo: 'Prueba de carga', responsable: 'Proveedor eléctrico', soporte: 'Informe técnico', verificado: true },
    { fecha: '2026-08-18', activo: 'cub', tipo: 'Diagnóstico técnico inicial', responsable: 'Ingeniera de BRIICU', soporte: 'Informe firmado', verificado: true },
    { fecha: '2026-07-18', activo: 'inc', tipo: 'Recarga de extintores', responsable: 'Proveedor de extintores', soporte: 'Factura', verificado: false },
    { fecha: '2026-06-02', activo: 'bom', tipo: 'Mantenimiento preventivo', responsable: 'Proveedor de bombas', soporte: 'Informe de servicio', verificado: true },
    { fecha: '2026-03-14', activo: 'asc', tipo: 'Mantenimiento preventivo', responsable: 'Proveedor de ascensores', soporte: 'Informe de servicio', verificado: true }
  ],

  /* Plan de inversión, en orden de prioridad. */
  plan: [
    { activo: 'asc', titulo: 'Ajuste de frenos y recertificación', costo: 8500000, plazo: 'Antes del 20 ene. 2027', fuente: 'Fondo de imprevistos' },
    { activo: 'bom', titulo: 'Cambio de sello mecánico', costo: 2300000, plazo: 'Diciembre de 2026', fuente: 'Fondo de imprevistos' },
    { activo: 'fac', titulo: 'Sellado de juntas, costado norte', costo: 14000000, plazo: 'Primer semestre de 2027', fuente: 'Decisión de la asamblea' }
  ],

  /* Vencimientos de certificados y documentos. */
  vencimientos: [
    { activo: 'asc', titulo: 'Certificado del ascensor', fecha: '2027-01-20', accion: 'Programar recertificación antes de la asamblea' }
  ]
};
