// ============================================
// MODELOS Y INTERFACES DE LA APLICACIÓN
// ============================================

/**
 * Usuario autenticado
 */
export interface User {
  id: string;
  nombre: string;
  email: string;
  telefono: string;
  departamento: string;
  rol: UserRole;
  area?: string;
  activo: boolean;
  ultimaActividad?: Date;
}

/**
 * Roles disponibles en el sistema
 */
export enum UserRole {
  OPERARIO = 'OPERARIO',           // Trabajador en campo
  SUPERVISOR = 'SUPERVISOR',       // Supervisor de área
  RESPONSABLE_SST = 'RESPONSABLE_SST', // Responsable de Seguridad
  ADMINISTRADOR = 'ADMINISTRADOR'  // Administrador del sistema
}

/**
 * Token JWT decodificado
 */
export interface JwtToken {
  sub: string;
  email: string;
  rol: string;
  iat: number;
  exp: number;
  aud: string;
}

/**
 * Credenciales de login
 */
export interface LoginRequest {
  email: string;
  password: string;
  rememberMe?: boolean;
}

/**
 * Respuesta del servidor al login
 */
export interface LoginResponse {
  token: string;
  usuario: User;
  expiresIn: number;
}

/**
 * Estadísticas de reportes
 */
export interface Reportstats {
  totalReportes: number;
  reportesPendientes: number;
  reportesResueltos: number;
  reportesCriticos: number;
  trendWeek: number; // % de cambio vs semana anterior
}

/**
 * Condición o acto inseguro
 */
export interface Condicion {
  id: string;
  nombre: string;
  descripcion: string;
  nivelRiesgo: 'BAJO' | 'MEDIO' | 'ALTO' | 'CRÍTICO';
}

/**
 * Área de trabajo
 */
export interface Area {
  id: string;
  nombre: string;
  descripcion?: string;
  responsableId?: string;
}

/**
 * Tipo de reporte
 */
export interface TipoReporte {
  id: string;
  nombre: string;
  descripcion?: string;
}

/**
 * Reporte de inseguridad
 */
export interface Reporte {
  id: string;
  titulo: string;
  descripcion: string;
  ubicacion: string;
  area: Area;
  condicion: Condicion;
  nivelRiesgo: 'BAJO' | 'MEDIO' | 'ALTO' | 'CRÍTICO';
  tipoReporte?: TipoReporte;
  estado: ReporteEstado;
  fechaReporte: Date;
  fechaResolucion?: Date;
  reportadoPor: User;
  asignadoA?: User;
  evidencias: Evidencia[];
  observaciones?: string;
  personasAfectadas?: number;
  tieneTestigos?: boolean;
  tienePlanAccion?: boolean;
  planAccion?: PlanAccionIA;
  plazoResolucion?: Date;
  accionesCorrectivas?: string;
  imagenGeneral?: string; // URL o base64
  estado_sincronizacion?: 'PENDIENTE' | 'SINCRONIZADO' | 'ERROR';
  /** Id del AnalisisIA de clasificacion de riesgo creado automaticamente al guardar el reporte. */
  analysisId?: string;
}

/**
 * Resultado de la clasificacion de riesgo mediante IA para un reporte (GET /api/analisis/{id}).
 * Origen indica si realmente proviene de Azure OpenAI (unico caso valido para metricas de tesis)
 * o de un mecanismo de continuidad (HEURISTIC/NULL_CLIENT) o de un fallo (ERROR).
 */
export interface AnalisisClasificacionIA {
  analysisId: string;
  reporteId: string;
  status: 'Pending' | 'Processing' | 'Completed' | 'Failed';
  tipoRiesgo: string | null;
  nivelRiesgo: string | null;
  prioridad: string | null;
  justificacion: string | null;
  recomendaciones: string[];
  origen: 'AZURE_OPENAI' | 'HEURISTIC' | 'NULL_CLIENT' | 'ERROR' | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  mensajeError: string | null;
}

/**
 * Estados posibles de un reporte
 */
export enum ReporteEstado {
  NUEVO = 'NUEVO',
  EN_REVISIÓN = 'EN_REVISIÓN',
  ASIGNADO = 'ASIGNADO',
  EN_CORRECCIÓN = 'EN_CORRECCIÓN',
  RESUELTO = 'RESUELTO',
  CERRADO = 'CERRADO',
  RECHAZADO = 'RECHAZADO'
}

/**
 * Evidencia adjunta a un reporte
 */
export interface Evidencia {
  id?: string;
  tipo: 'IMAGEN' | 'DOCUMENTO';
  nombre: string;
  url?: string;
  data?: string; // Base64 para offline
  fechaCarga: Date;
  tamaño?: number;
}

/**
 * Análisis predictivo / IA
 */
export interface AnálisisIA {
  id: string;
  tipo: 'ALERTA_PREDICCIÓN' | 'RECOMENDACIÓN' | 'ESTADÍSTICA';
  título: string;
  descripción: string;
  nivelConfianza: number; // 0-100
  accionRecomendada?: string;
  areasAfectadas?: Area[];
  fechaGeneración: Date;
  visto: boolean;
  esCritico: boolean;
}

/**
 * Dato estadístico para gráficos
 */
export interface EstadísticaGráfico {
  label: string;
  valor: number;
  porcentaje?: number;
}

/**
 * Respuesta genérica del API
 */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  timestamp?: Date;
}

/**
 * Reporte para almacenamiento offline
 */
export interface ReportePendienteSincronización {
  id: string;
  reporte: Partial<Reporte>;
  fechaCreacion: Date;
  intentosFallidos: number;
  ultimoError?: string;
}

// ─── Plan de Acción IA ────────────────────────────────────────────────────────

export interface PlanAccionIA {
  acciones: string[];
  recursos: {
    economicos: string;
    tiempo: string;
    personal: string;
  };
  responsable: string;
  tiempoEjecucion: {
    tipo: 'INMEDIATO' | 'CORTO_PLAZO' | 'MEDIANO_PLAZO';
    descripcion: string;
    diasEstimados: number;
  };
  normativaAplicable: string[];
  disclaimer: string;
  generadoConIA: boolean;
  /** Origen real del plan: solo AZURE_OPENAI proviene realmente del modelo de IA (ver reglas de tesis). */
  origen?: 'AZURE_OPENAI' | 'HEURISTIC' | 'NULL_CLIENT' | 'ERROR';
}
