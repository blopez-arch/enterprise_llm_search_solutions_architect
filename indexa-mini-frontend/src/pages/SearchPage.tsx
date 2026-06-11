// src/pages/SearchPage.tsx

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Collapse,
  Divider,
  FormControlLabel,
  IconButton,
  InputAdornment,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
  Checkbox,
} from "@mui/material";

import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import ListRoundedIcon from "@mui/icons-material/ListRounded";
import GridViewRoundedIcon from "@mui/icons-material/GridViewRounded";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import ThumbUpAltOutlinedIcon from "@mui/icons-material/ThumbUpAltOutlined";
import ThumbDownAltOutlinedIcon from "@mui/icons-material/ThumbDownAltOutlined";
import CircleRoundedIcon from "@mui/icons-material/CircleRounded";

const apiUrl = import.meta.env.VITE_API_URL;

const DEFAULT_SOURCE_DRIVE_ID = "a754000f-16ab-4451-b6c9-42e7c70a32c2";

type AuthUser = {
  id?: string;
  email?: string;
  displayName?: string;
  name?: string;
  role?: string;
  pictureUrl?: string;
};

type AuthMeResponse = {
  user?: AuthUser;
  tenant?: {
    id: string;
    name?: string;
  };
};

type SearchMode = "semantic" | "lexical" | "hybrid";

type SearchResponse = {
  traceId: string;
  query: string;
  mode: SearchMode;
  results: SearchResultDto[];
  pagination: {
    limit: number;
    offset: number;
    returned: number;
    hasMore: boolean;
  };
  timings: {
    requestValidationLatencyMs: number;
    lexicalLatencyMs: number;
    semanticLatencyMs: number;
    mergeLatencyMs: number;
    authorizationLatencyMs: number;
    totalLatencyMs: number;
    auditLatencyMs: number;
  };
};

type SearchResultDto = {
  chunkId: string;
  documentId: string;
  driveFileId: string;
  title: string;
  snippet: string | null;
  score: number;
  scoreBreakdown: {
    lexicalScoreNorm: number;
    semanticScore: number;
    metadataScore: number;
    recencyScore: number;
    rrfScore: number;
    finalScore: number;
    sources: string[];
  };
  metadata: {
    sourceDriveId?: string;
    sourcePath?: string;
    mimeType?: string;
    sectionTitle?: string;
    [key: string]: unknown;
  };
  driveUrl: string;
  traceId: string;
};

export function SearchPage() {
  const navigate = useNavigate();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [query, setQuery] = useState("Dania");
  const [mode, setMode] = useState<SearchMode>("hybrid");
  const [sourceDriveId, setSourceDriveId] = useState(DEFAULT_SOURCE_DRIVE_ID);

  const [showFilters, setShowFilters] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [results, setResults] = useState<SearchResultDto[]>([]);
  const [pagination, setPagination] = useState<SearchResponse["pagination"] | null>(null);
  const [timings, setTimings] = useState<SearchResponse["timings"] | null>(null);
  const [traceId, setTraceId] = useState<string>("—");
  const [lastQuery, setLastQuery] = useState<string>("");

  useEffect(() => {
    async function loadMe() {
      try {
        setIsAuthLoading(true);

        const res = await fetch(`${apiUrl}/auth/me`, {
          method: "GET",
          credentials: "include",
        });

        if (res.status === 401) {
          navigate("/login", { replace: true });
          return;
        }

        if (!res.ok) {
          throw new Error("No se pudo obtener el usuario autenticado.");
        }

        const data: AuthMeResponse | AuthUser = await res.json();
        const resolvedUser = "user" in data && data.user ? data.user : (data as AuthUser);

        setUser(resolvedUser);
      } catch (error) {
        setAuthError(
          error instanceof Error
            ? error.message
            : "Ocurrió un error cargando la sesión.",
        );
      } finally {
        setIsAuthLoading(false);
      }
    }

    loadMe();
  }, [navigate]);

  const initials = useMemo(() => {
    const name = user?.displayName || user?.name || user?.email || "Usuario";

    return name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("");
  }, [user]);

  async function handleSearch(offset = 0) {
    const cleanQuery = query.trim();

    if (!cleanQuery) {
      setSearchError("Escribe una consulta para buscar.");
      return;
    }

    setIsSearching(true);
    setSearchError(null);

    try {
      const res = await fetch(`${apiUrl}/search`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          query: cleanQuery,
          filters: {
            sourceDriveId,
          },
          mode,
          limit: 20,
          offset,
        }),
      });

      if (res.status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      if (!res.ok) {
        const message = await readApiError(res);
        throw new Error(message || "No se pudo ejecutar la búsqueda.");
      }

      const data: SearchResponse = await res.json();

      setResults(data.results ?? []);
      setPagination(data.pagination);
      setTimings(data.timings);
      setTraceId(data.traceId);
      setLastQuery(data.query);
    } catch (error) {
      setResults([]);
      setPagination(null);
      setTimings(null);
      setSearchError(
        error instanceof Error
          ? error.message
          : "Ocurrió un error ejecutando la búsqueda.",
      );
    } finally {
      setIsSearching(false);
    }
  }

  if (isAuthLoading) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          bgcolor: "#f5f7fb",
        }}
      >
        <Stack spacing={2} alignItems="center">
          <CircularProgress />
          <Typography sx={{ color: "#52637a", fontWeight: 700 }}>
            Validando sesión...
          </Typography>
        </Stack>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#f5f7fb",
        display: "grid",
        gridTemplateColumns: "244px 1fr",
      }}
    >
      <Sidebar user={user} initials={initials} />

      <Box sx={{ minWidth: 0 }}>
        <Topbar
          latencyMs={timings?.totalLatencyMs}
          traceId={traceId}
          mode={mode}
        />

        <Box
          component="main"
          sx={{
            px: { xs: 2, md: 5 },
            py: 3,
            maxWidth: 1320,
            mx: "auto",
          }}
        >
          {authError && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 3 }}>
              {authError}
            </Alert>
          )}

          {searchError && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 3 }}>
              {searchError}
            </Alert>
          )}

          <Card
            sx={{
              borderRadius: 4,
              border: "1px solid #dce3ee",
              boxShadow: "0 8px 28px rgba(15, 23, 42, 0.06)",
              mb: 3,
            }}
          >
            <CardContent sx={{ p: 3 }}>
              <Stack spacing={2}>
                <Stack direction="row" spacing={1.5}>
                  <TextField
                    fullWidth
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") handleSearch(0);
                    }}
                    placeholder="Buscar documentos, personas, RFC, constancias, CVs..."
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <SearchRoundedIcon sx={{ color: "#8ba0bc" }} />
                        </InputAdornment>
                      ),
                    }}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: 2,
                        bgcolor: "#fff",
                        fontWeight: 700,
                      },
                    }}
                  />

                  <Button
                    variant="contained"
                    onClick={() => handleSearch(0)}
                    disabled={isSearching}
                    sx={{
                      px: 3,
                      bgcolor: "#073bb7",
                      borderRadius: 2,
                      fontWeight: 800,
                      minWidth: 104,
                      boxShadow: "none",
                      "&:hover": {
                        bgcolor: "#052f95",
                        boxShadow: "none",
                      },
                    }}
                  >
                    {isSearching ? (
                      <CircularProgress size={20} color="inherit" />
                    ) : (
                      "Buscar"
                    )}
                  </Button>

                  <Button
                    variant="outlined"
                    sx={{
                      px: 2.5,
                      borderRadius: 2,
                      color: "#1f2a44",
                      borderColor: "#cbd6e5",
                      fontWeight: 800,
                    }}
                    onClick={() => {
                      setQuery("");
                      setResults([]);
                      setPagination(null);
                      setTimings(null);
                      setTraceId("—");
                      setLastQuery("");
                    }}
                  >
                    Limpiar
                  </Button>
                </Stack>

                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {["Dania", "CV", "Constancia", "Opinión cumplimiento", "Declaración anual"].map(
                    (item) => (
                      <Chip
                        key={item}
                        label={item}
                        onClick={() => setQuery(item)}
                        sx={{
                          bgcolor: "#eef3f8",
                          color: "#42526b",
                          fontWeight: 800,
                        }}
                      />
                    ),
                  )}
                </Stack>

                <Typography sx={{ color: "#667997", fontSize: 13, fontWeight: 600 }}>
                  La búsqueda usa modo <strong>{mode}</strong>, filtros por Drive y scoring
                  semántico/lexical/metadata.
                </Typography>

                <Box>
                  <Button
                    startIcon={<FilterAltOutlinedIcon />}
                    endIcon={
                      <ExpandMoreRoundedIcon
                        sx={{
                          transform: showFilters ? "rotate(180deg)" : "rotate(0deg)",
                          transition: "0.2s",
                        }}
                      />
                    }
                    onClick={() => setShowFilters((value) => !value)}
                    sx={{
                      px: 0,
                      color: "#073bb7",
                      fontWeight: 800,
                      textTransform: "none",
                    }}
                  >
                    Mostrar filtros
                  </Button>

                  <Collapse in={showFilters}>
                    <Stack
                      direction={{ xs: "column", md: "row" }}
                      spacing={2}
                      sx={{
                        mt: 1.5,
                        p: 2,
                        borderRadius: 3,
                        bgcolor: "#f8fafc",
                        border: "1px solid #e1e8f2",
                      }}
                    >
                      <Box sx={{ minWidth: 190 }}>
                        <Typography sx={{ fontWeight: 900, fontSize: 13, mb: 0.8 }}>
                          Modo de búsqueda
                        </Typography>

                        <Select
                          fullWidth
                          size="small"
                          value={mode}
                          onChange={(event) => setMode(event.target.value as SearchMode)}
                          sx={{ bgcolor: "#fff", borderRadius: 2 }}
                        >
                          <MenuItem value="hybrid">Hybrid</MenuItem>
                          <MenuItem value="semantic">Semantic</MenuItem>
                          <MenuItem value="lexical">Lexical</MenuItem>
                        </Select>
                      </Box>

                      <Box sx={{ flex: 1 }}>
                        <Typography sx={{ fontWeight: 900, fontSize: 13, mb: 0.8 }}>
                          Source Drive ID
                        </Typography>

                        <TextField
                          fullWidth
                          size="small"
                          value={sourceDriveId}
                          onChange={(event) => setSourceDriveId(event.target.value)}
                          sx={{
                            "& .MuiOutlinedInput-root": {
                              bgcolor: "#fff",
                              borderRadius: 2,
                              fontFamily: "monospace",
                              fontSize: 13,
                            },
                          }}
                        />
                      </Box>

                      <Stack direction="row" alignItems="end" spacing={2}>
                        <FormControlLabel
                          control={<Checkbox defaultChecked />}
                          label="Respetar permisos"
                        />
                      </Stack>
                    </Stack>
                  </Collapse>
                </Box>
              </Stack>
            </CardContent>
          </Card>

          <Stack
            direction="row"
            sx={{ mb: 2 , width: "100%", alignItems: 'center', justifyContent: 'space-between'}}
          >
            <Stack direction="column" alignItems="center" spacing={0.5}>
              <Typography sx={{ fontSize: 20, fontWeight: 900, color: "#111827" }}>
                {pagination
                  ? `${pagination.returned} resultados encontrados`
                  : "Ejecuta una búsqueda"}
              </Typography>

              <Typography sx={{ color: "#667997", fontWeight: 700, fontSize: 13 }}>
                {pagination
                  ? `Query: "${lastQuery}" · offset ${pagination.offset} · limit ${pagination.limit}`
                  : "Ordenados por relevancia semántica"}
              </Typography>

              <Typography sx={{ color: "#667997", fontWeight: 600, fontSize: 12, mt: 1.5 }}>
                Los resultados respetan permisos y trazabilidad al documento original.
              </Typography>
            </Stack>

            <Stack direction="row" spacing={1}>
              <Box
                sx={{
                  display: "flex",
                  bgcolor: "#eef3f8",
                  borderRadius: 2,
                  p: 0.3,
                }}
              >
                <IconButton
                  size="small"
                  sx={{
                    bgcolor: "#fff",
                    borderRadius: 1.5,
                    boxShadow: "0 1px 4px rgba(15,23,42,0.12)",
                  }}
                >
                  <ListRoundedIcon fontSize="small" />
                </IconButton>

                <IconButton size="small">
                  <GridViewRoundedIcon fontSize="small" />
                </IconButton>
              </Box>

              <Button
                variant="outlined"
                startIcon={<FileDownloadOutlinedIcon />}
                sx={{
                  borderRadius: 2,
                  color: "#8395ad",
                  borderColor: "#cbd6e5",
                  fontWeight: 800,
                }}
              >
                Exportar
              </Button>
            </Stack>
          </Stack>

          {timings && <TimingsCard timings={timings} />}

          <Stack spacing={2}>
            {results.map((result) => (
              <ResultCard key={result.chunkId} result={result} />
            ))}
          </Stack>

          {pagination?.hasMore && (
            <Box sx={{ display: "flex", justifyContent: "center", mt: 3 }}>
              <Button
                variant="outlined"
                disabled={isSearching}
                onClick={() => handleSearch(pagination.offset + pagination.limit)}
                sx={{
                  borderRadius: 2,
                  fontWeight: 900,
                  borderColor: "#cbd6e5",
                  color: "#073bb7",
                }}
              >
                Cargar más resultados
              </Button>
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}

function Sidebar({
  user,
  initials,
}: {
  user: AuthUser | null;
  initials: string;
}) {
  const displayName = user?.displayName || user?.name || user?.email || "Usuario";
  const role = user?.role || "Fiscal";

  return (
    <Box
      sx={{
        bgcolor: "#ffffff",
        borderRight: "1px solid #dce3ee",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <Box sx={{ px: 3, py: 3 }}>
        <Typography
          sx={{
            color: "#073bb7",
            fontWeight: 900,
            fontSize: 20,
            letterSpacing: "-0.03em",
          }}
        >
          Indexa Mini
        </Typography>
      </Box>

      <Divider />

      <Stack spacing={0.7} sx={{ px: 2, py: 2, flex: 1 }}>
        <NavItem active label="Buscar documentos" />
        <NavItem label="Historial de búsquedas" />
        <NavItem label="Documentos indexados" disabled />
        <NavItem label="Jobs de ingesta" disabled />
        <NavItem label="Analytics" disabled />
        <NavItem label="Administración" disabled />
      </Stack>

      <Box sx={{ p: 2, borderTop: "1px solid #dce3ee" }}>
        <Chip
          size="small"
          label="DEV · us-central1"
          sx={{
            bgcolor: "#fff3cd",
            color: "#9a6700",
            fontWeight: 800,
            mb: 2,
          }}
        />

        <Stack direction="row" spacing={1.2} alignItems="center">
          <Avatar
            src={user?.pictureUrl}
            sx={{
              width: 34,
              height: 34,
              bgcolor: "#073bb7",
              fontSize: 13,
              fontWeight: 900,
            }}
          >
            {initials || "U"}
          </Avatar>

          <Box sx={{ minWidth: 0 }}>
            <Typography noWrap sx={{ fontWeight: 900, fontSize: 14 }}>
              {displayName}
            </Typography>
            <Typography noWrap sx={{ color: "#52637a", fontSize: 12, fontWeight: 700 }}>
              Rol: {role}
            </Typography>
          </Box>
        </Stack>
      </Box>
    </Box>
  );
}

function NavItem({
  label,
  active,
  disabled,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <Box
      sx={{
        px: 1.5,
        py: 1.15,
        borderRadius: 2,
        bgcolor: active ? "#eef4ff" : "transparent",
        color: disabled ? "#8ca0ba" : active ? "#073bb7" : "#2f3b52",
        fontWeight: 900,
        fontSize: 14,
        cursor: disabled ? "default" : "pointer",
      }}
    >
      {label}
    </Box>
  );
}

function Topbar({
  latencyMs,
  traceId,
  mode,
}: {
  latencyMs?: number;
  traceId: string;
  mode: SearchMode;
}) {
  return (
    <Box
      sx={{
        height: 74,
        bgcolor: "#ffffff",
        borderBottom: "1px solid #dce3ee",
        px: 3,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <Box>
        <Typography sx={{ fontSize: 24, fontWeight: 900, color: "#111827" }}>
          Búsqueda documental
        </Typography>
        <Typography sx={{ color: "#52637a", fontWeight: 700, fontSize: 14 }}>
          Encuentra documentos fiscales y contables en Drive con trazabilidad semántica.
        </Typography>
      </Box>

      <Stack direction="row" spacing={2} alignItems="center">
        <Chip
          icon={
            <CircleRoundedIcon
              sx={{
                fontSize: "10px !important",
                color: "#10b981 !important",
              }}
            />
          }
          label={`Índice activo · ${mode}`}
          sx={{
            bgcolor: "#dcfce7",
            color: "#047857",
            fontWeight: 900,
          }}
        />

        <Typography sx={{ color: "#52637a", fontSize: 13, fontWeight: 700 }}>
          {latencyMs ? `${latencyMs} ms` : "— ms"} · traceId: {shortTraceId(traceId)}
        </Typography>
      </Stack>
    </Box>
  );
}

function ResultCard({ result }: { result: SearchResultDto }) {
  const scorePercent = Math.round(result.score * 100);
  const sourcePath = result.metadata.sourcePath || "Ruta no disponible";
  const mimeType = result.metadata.mimeType || "application/octet-stream";
  const sectionTitle = result.metadata.sectionTitle;
  const snippet = result.snippet || sectionTitle || "Sin snippet disponible para este chunk.";
  const fileTypeLabel = getFileTypeLabel(mimeType);

  return (
    <Card
      sx={{
        borderRadius: 3,
        border: "1px solid #dce3ee",
        boxShadow: "none",
      }}
    >
      <CardContent sx={{ p: 2.5 }}>
        <Stack direction="row" alignItems="flex-start" spacing={2}>
          <Box sx={{ pt: 0.3 }}>{getFileIcon(mimeType)}</Box>

          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" justifyContent="space-between" spacing={2}>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 900, color: "#111827", fontSize: 16 }}>
                  {result.title}
                </Typography>

                {sectionTitle && (
                  <Typography sx={{ color: "#667997", fontSize: 13, fontWeight: 800, mt: 0.4 }}>
                    Sección: {sectionTitle}
                  </Typography>
                )}
              </Box>

              <Chip
                label={`${scorePercent}% relevancia`}
                sx={{
                  bgcolor: getScoreColor(result.score).bg,
                  color: getScoreColor(result.score).fg,
                  fontWeight: 900,
                }}
              />
            </Stack>

            <Typography
              sx={{
                color: "#40516a",
                fontWeight: 700,
                mt: 1.5,
                mb: 1.2,
                lineHeight: 1.55,
              }}
            >
              {snippet}
            </Typography>

            <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap sx={{ mb: 1.2 }}>
              <Chip
                size="small"
                label={fileTypeLabel}
                sx={{
                  bgcolor: "#eef3f8",
                  color: "#42526b",
                  fontWeight: 800,
                  fontSize: 12,
                }}
              />

              <Chip
                size="small"
                label={`Score ${result.score?.toFixed(6)}`}
                sx={{
                  bgcolor: "#eef3f8",
                  color: "#42526b",
                  fontWeight: 800,
                  fontSize: 12,
                }}
              />

              <Chip
                size="small"
                label={`Semantic ${result.scoreBreakdown.semanticScore?.toFixed(6)}`}
                sx={{
                  bgcolor: "#eef3f8",
                  color: "#42526b",
                  fontWeight: 800,
                  fontSize: 12,
                }}
              />

              <Chip
                size="small"
                label={`Lexical ${result.scoreBreakdown.lexicalScoreNorm?.toFixed(6)}`}
                sx={{
                  bgcolor: "#eef3f8",
                  color: "#42526b",
                  fontWeight: 800,
                  fontSize: 12,
                }}
              />

              {
                result.scoreBreakdown.metadataScore > 0 && (
                  <Chip
                    size="small"
                    label={`Metadata ${result.scoreBreakdown.metadataScore.toFixed(6)}`}
                    sx={{
                      bgcolor: "#eef3f8",
                      color: "#42526b",
                      fontWeight: 800,
                      fontSize: 12,
                    }}
                  />
                )
              }
              {result.scoreBreakdown.recencyScore > 0 && (
                <Chip
                  size="small"
                  label={`Recency ${result.scoreBreakdown.recencyScore.toFixed(6)}`}
                  sx={{
                    bgcolor: "#eef3f8",
                    color: "#42526b",
                    fontWeight: 800,
                    fontSize: 12,
                  }}
                />
              )}
              {result.scoreBreakdown.rrfScore > 0 && (
                <Chip
                  size="small"
                  label={`RRF ${result.scoreBreakdown.rrfScore.toFixed(6)}`}
                  sx={{
                    bgcolor: "#eef3f8",
                    color: "#42526b",
                    fontWeight: 800,
                    fontSize: 12,
                  }}
                />
              )}
              {result.scoreBreakdown.finalScore > 0 && (
                <Chip
                  size="small"
                  label={`Final ${result.scoreBreakdown.finalScore.toFixed(6)}`}
                  sx={{
                    bgcolor: "#eef3f8",
                    color: "#42526b",
                    fontWeight: 800,
                    fontSize: 12,
                  }}
                />
              )}

              {result.scoreBreakdown.sources.map((source) => (
                <Chip
                  key={source}
                  size="small"
                  label={source}
                  sx={{
                    bgcolor: "#d1fae5",
                    color: "#047857",
                    fontWeight: 800,
                    fontSize: 12,
                  }}
                />
              ))}
            </Stack>

            <Typography sx={{ color: "#40516a", fontSize: 13, fontWeight: 700 }}>
              {sourcePath}
            </Typography>

            <Typography sx={{ color: "#8395ad", fontSize: 12, fontWeight: 800, mt: 1.2 }}>
              Chunk: {result.chunkId} · Documento: {result.documentId}
            </Typography>

            <Typography sx={{ color: "#8395ad", fontSize: 12, fontWeight: 800, mt: 0.4 }}>
              Drive file: {result.driveFileId} · Source drive:{" "}
              {result.metadata.sourceDriveId || "—"}
            </Typography>

            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 2 }}>
              <Stack direction="row" spacing={1}>
                <Button
                  variant="contained"
                  startIcon={<OpenInNewRoundedIcon />}
                  href={result.driveUrl}
                  target="_blank"
                  rel="noreferrer"
                  sx={{
                    bgcolor: "#073bb7",
                    borderRadius: 2,
                    fontWeight: 900,
                    boxShadow: "none",
                    "&:hover": {
                      bgcolor: "#052f95",
                      boxShadow: "none",
                    },
                  }}
                >
                  Abrir en Drive
                </Button>

                <Button
                  variant="outlined"
                  sx={{
                    borderRadius: 2,
                    color: "#1f2a44",
                    borderColor: "#cbd6e5",
                    fontWeight: 900,
                  }}
                >
                  Ver detalle
                </Button>
              </Stack>

              <Stack direction="row" spacing={0.5}>
                <IconButton size="small">
                  <ThumbUpAltOutlinedIcon fontSize="small" sx={{ color: "#8ba0bc" }} />
                </IconButton>
                <IconButton size="small">
                  <ThumbDownAltOutlinedIcon fontSize="small" sx={{ color: "#8ba0bc" }} />
                </IconButton>
              </Stack>
            </Stack>
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}

function TimingsCard({ timings }: { timings: SearchResponse["timings"] }) {
  const items = [
    ["Total", timings.totalLatencyMs],
    ["Semantic", timings.semanticLatencyMs],
    ["Lexical", timings.lexicalLatencyMs],
    ["Merge", timings.mergeLatencyMs],
    ["Authz", timings.authorizationLatencyMs],
    ["Audit", timings.auditLatencyMs],
  ];

  return (
    <Card
      sx={{
        borderRadius: 3,
        border: "1px solid #dce3ee",
        boxShadow: "none",
        mb: 2,
        bgcolor: "#ffffff",
      }}
    >
      <CardContent sx={{ py: 1.5 }}>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {items.map(([label, value]) => (
            <Chip
              key={label}
              size="small"
              label={`${label}: ${value} ms`}
              sx={{
                bgcolor: "#eef3f8",
                color: "#42526b",
                fontWeight: 800,
              }}
            />
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
}

function getFileIcon(mimeType: string) {
  if (mimeType.includes("pdf")) {
    return <DescriptionOutlinedIcon sx={{ color: "#e11d48" }} />;
  }

  if (mimeType.includes("spreadsheet") || mimeType.includes("excel")) {
    return <TableChartOutlinedIcon sx={{ color: "#16a34a" }} />;
  }

  if (mimeType.includes("image")) {
    return <ImageOutlinedIcon sx={{ color: "#7c3aed" }} />;
  }

  if (mimeType.includes("wordprocessingml") || mimeType.includes("document")) {
    return <ArticleOutlinedIcon sx={{ color: "#2563eb" }} />;
  }

  return <InsertDriveFileOutlinedIcon sx={{ color: "#64748b" }} />;
}

function getFileTypeLabel(mimeType: string) {
  if (mimeType.includes("pdf")) return "PDF";
  if (mimeType.includes("png")) return "PNG";
  if (mimeType.includes("jpeg") || mimeType.includes("jpg")) return "Imagen";
  if (mimeType.includes("spreadsheet") || mimeType.includes("excel")) return "Excel";
  if (mimeType.includes("wordprocessingml")) return "DOCX";
  if (mimeType.includes("document")) return "Documento";
  return "Archivo";
}

function getScoreColor(score: number) {
  if (score >= 0.75) {
    return {
      bg: "#dcfce7",
      fg: "#047857",
    };
  }

  if (score >= 0.25) {
    return {
      bg: "#fef3c7",
      fg: "#92400e",
    };
  }

  return {
    bg: "#fee2e2",
    fg: "#991b1b",
  };
}

function shortTraceId(traceId: string) {
  if (!traceId || traceId === "—") return "—";
  return traceId.slice(0, 8);
}

async function readApiError(response: Response): Promise<string | null> {
  try {
    const body = await response.json();

    if (typeof body?.message === "string") return body.message;
    if (Array.isArray(body?.message)) return body.message.join(", ");
    if (typeof body?.error === "string") return body.error;

    return null;
  } catch {
    return null;
  }
}