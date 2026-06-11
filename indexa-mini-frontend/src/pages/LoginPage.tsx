// src/pages/LoginPage.tsx

import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  CssBaseline,
  Divider,
  Stack,
  ThemeProvider,
  Typography,
  createTheme,
} from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import CloudDoneOutlinedIcon from "@mui/icons-material/CloudDoneOutlined";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            ux_mode?: "popup" | "redirect";
            auto_select?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              type?: "standard" | "icon";
              theme?: "outline" | "filled_blue" | "filled_black";
              size?: "large" | "medium" | "small";
              text?: "signin_with" | "signup_with" | "continue_with" | "signin";
              shape?: "rectangular" | "pill" | "circle" | "square";
              logo_alignment?: "left" | "center";
              width?: number;
            },
          ) => void;
          prompt: () => void;
        };
      };
    };
  }
}

const theme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: "#073bb7",
      dark: "#052f95",
    },
    background: {
      default: "#f5f7fb",
      paper: "#ffffff",
    },
    text: {
      primary: "#111827",
      secondary: "#52637a",
    },
    divider: "#dce3ee",
  },
  typography: {
    fontFamily:
      'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h4: {
      fontWeight: 800,
      letterSpacing: "-0.04em",
    },
    h5: {
      fontWeight: 800,
      letterSpacing: "-0.03em",
    },
    button: {
      textTransform: "none",
      fontWeight: 700,
    },
  },
  shape: {
    borderRadius: 14,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          minHeight: 44,
          boxShadow: "none",
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          border: "1px solid #dce3ee",
          boxShadow: "0 14px 40px rgba(15, 23, 42, 0.06)",
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 700,
        },
      },
    },
  },
});

type LoginPageProps = {
  onAuthenticated?: () => void;
};

export function LoginPage({ onAuthenticated }: LoginPageProps) {
  const googleButtonRef = useRef<HTMLDivElement | null>(null);

  const [isGoogleReady, setIsGoogleReady] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const apiUrl = import.meta.env.VITE_API_URL;

  useEffect(() => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );

    if (existingScript) {
      setIsGoogleReady(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => setIsGoogleReady(true);
    script.onerror = () => {
      setErrorMessage("No se pudo cargar Google Identity Services.");
    };

    document.body.appendChild(script);
  }, []);

  useEffect(() => {
    if (!isGoogleReady || !googleButtonRef.current || !window.google) return;

    if (!googleClientId) {
      setErrorMessage("Falta VITE_GOOGLE_CLIENT_ID en el frontend.");
      return;
    }

    window.google.accounts.id.initialize({
      client_id: googleClientId,
      ux_mode: "popup",
      auto_select: false,
      callback: async (response) => {
        setErrorMessage(null);

        const idToken = response.credential;

        if (!idToken) {
          setErrorMessage("Google no devolvió un ID token válido.");
          return;
        }

        try {
          setIsSubmitting(true);

          const res = await fetch(`${apiUrl}/auth/google/session`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            credentials: "include",
            body: JSON.stringify({ idToken }),
          });

          if (!res.ok) {
            const body = await safeReadError(res);
            throw new Error(body || "No se pudo crear la sesión.");
          }

          onAuthenticated?.();
        } catch (error) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Ocurrió un error al iniciar sesión.",
          );
        } finally {
          setIsSubmitting(false);
        }
      },
    });

    googleButtonRef.current.innerHTML = "";

    window.google.accounts.id.renderButton(googleButtonRef.current, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: "signin_with",
      shape: "rectangular",
      logo_alignment: "left",
      width: 360,
    });
  }, [apiUrl, googleClientId, isGoogleReady, onAuthenticated]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />

      <Box
        sx={{
          minHeight: "100vh",
          bgcolor: "background.default",
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            md: "460px 1fr",
          },
        }}
      >
        <Box
          sx={{
            display: { xs: "none", md: "flex" },
            flexDirection: "column",
            justifyContent: "space-between",
            borderRight: "1px solid",
            borderColor: "divider",
            bgcolor: "#ffffff",
            px: 4,
            py: 3,
          }}
        >
          <Box>
            <Typography
              sx={{
                color: "primary.main",
                fontWeight: 900,
                fontSize: 24,
                letterSpacing: "-0.04em",
                mb: 7,
              }}
            >
              Indexa Mini
            </Typography>

            <Chip
              size="small"
              label="DEV · us-central1"
              sx={{
                bgcolor: "#fff3cd",
                color: "#9a6700",
                fontWeight: 800,
                mb: 3,
              }}
            />

            <Typography variant="h4" sx={{ mb: 2 }}>
              Búsqueda documental con trazabilidad semántica.
            </Typography>

            <Typography sx={{ color: "text.secondary", lineHeight: 1.7, mb: 4 }}>
              Encuentra documentos fiscales y contables en Drive usando contenido,
              metadata, snippets, score de relevancia y link al archivo original.
            </Typography>

            <Stack spacing={2}>
              <FeatureItem
                icon={<SearchRoundedIcon />}
                title="Búsqueda semántica"
                description="Consulta documentos por intención, no solo por nombre."
              />

              <FeatureItem
                icon={<DescriptionOutlinedIcon />}
                title="Resultados trazables"
                description="Cada resultado conserva ruta, snippet y origen en Drive."
              />

              <FeatureItem
                icon={<ShieldOutlinedIcon />}
                title="Acceso interno"
                description="Sesión backend segura con cookie HTTP-only."
              />
            </Stack>
          </Box>

          <Box
            sx={{
              border: "1px solid",
              borderColor: "divider",
              borderRadius: 3,
              p: 2,
              bgcolor: "#f8fafc",
            }}
          >
            <Stack direction="row" spacing={1.2} alignItems="center">
              <CloudDoneOutlinedIcon sx={{ color: "#16a34a" }} />
              <Box>
                <Typography sx={{ fontWeight: 800, fontSize: 14 }}>
                  Índice activo
                </Typography>
                <Typography sx={{ color: "text.secondary", fontSize: 13 }}>
                  Vertex AI Vector Search · PostgreSQL metadata
                </Typography>
              </Box>
            </Stack>
          </Box>
        </Box>

        <Box
          sx={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            px: { xs: 2, sm: 4 },
            py: 5,
            position: "relative",
            overflow: "hidden",
          }}
        >
          <Box
            sx={{
              position: "absolute",
              inset: 0,
              background:
                "radial-gradient(circle at 70% 20%, rgba(7,59,183,0.10), transparent 32%), radial-gradient(circle at 30% 80%, rgba(16,185,129,0.10), transparent 30%)",
            }}
          />

          <Card
            sx={{
              width: "100%",
              maxWidth: 520,
              position: "relative",
              borderRadius: 4,
            }}
          >
            <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
              <Stack spacing={3}>
                <Box>
                  <Typography
                    sx={{
                      display: { xs: "block", md: "none" },
                      color: "primary.main",
                      fontWeight: 900,
                      fontSize: 22,
                      mb: 3,
                    }}
                  >
                    Indexa Mini
                  </Typography>

                  <Chip
                    size="small"
                    label="Acceso interno"
                    sx={{
                      bgcolor: "#eaf2ff",
                      color: "primary.main",
                      mb: 2,
                    }}
                  />

                  <Typography variant="h5" sx={{ mb: 1 }}>
                    Inicia sesión
                  </Typography>

                  <Typography sx={{ color: "text.secondary", lineHeight: 1.6 }}>
                    Usa tu cuenta de Google autorizada para entrar al buscador
                    documental del despacho.
                  </Typography>
                </Box>

                <Box
                  sx={{
                    border: "1px solid",
                    borderColor: "divider",
                    borderRadius: 3,
                    p: 2,
                    bgcolor: "#f8fafc",
                  }}
                >
                  <Stack spacing={1}>
                    <ResultPreview
                      title="Declaración Anual ISR 2023"
                      score="94% relevancia"
                    />
                    <ResultPreview
                      title="Opinión de Cumplimiento SAT"
                      score="88% relevancia"
                    />
                  </Stack>
                </Box>

                {errorMessage && (
                  <Alert severity="error" sx={{ borderRadius: 3 }}>
                    {errorMessage}
                  </Alert>
                )}

                <Box>
                  <Box
                    ref={googleButtonRef}
                    sx={{
                      minHeight: 44,
                      display: "flex",
                      justifyContent: "center",
                      opacity: isSubmitting ? 0.55 : 1,
                      pointerEvents: isSubmitting ? "none" : "auto",
                    }}
                  />

                  {!isGoogleReady && (
                    <Button
                      fullWidth
                      disabled
                      variant="outlined"
                      startIcon={<CircularProgress size={18} />}
                      sx={{ mt: 1 }}
                    >
                      Cargando Google...
                    </Button>
                  )}

                  {isSubmitting && (
                    <Stack
                      direction="row"
                      spacing={1}
                      alignItems="center"
                      justifyContent="center"
                      sx={{ mt: 2 }}
                    >
                      <CircularProgress size={16} />
                      <Typography sx={{ color: "text.secondary", fontSize: 13 }}>
                        Creando sesión segura...
                      </Typography>
                    </Stack>
                  )}
                </Box>

                <Divider />

                <Stack
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  justifyContent="space-between"
                  sx={{
                    color: "text.secondary",
                    fontSize: 13,
                  }}
                >
                  <Typography sx={{ fontSize: 13 }}>
                    Se creará una sesión backend con cookie segura.
                  </Typography>

                  <ArrowForwardRoundedIcon sx={{ fontSize: 18 }} />
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        </Box>
      </Box>
    </ThemeProvider>
  );
}

function FeatureItem({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <Stack direction="row" spacing={1.5}>
      <Box
        sx={{
          width: 38,
          height: 38,
          borderRadius: 2,
          bgcolor: "#eaf2ff",
          color: "primary.main",
          display: "grid",
          placeItems: "center",
          flexShrink: 0,
        }}
      >
        {icon}
      </Box>

      <Box>
        <Typography sx={{ fontWeight: 800, fontSize: 14 }}>{title}</Typography>
        <Typography sx={{ color: "text.secondary", fontSize: 13, mt: 0.2 }}>
          {description}
        </Typography>
      </Box>
    </Stack>
  );
}

function ResultPreview({ title, score }: { title: string; score: string }) {
  return (
    <Box
      sx={{
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 2.5,
        bgcolor: "#ffffff",
        p: 1.5,
      }}
    >
      <Stack direction="row" spacing={1.2} alignItems="center">
        <DescriptionOutlinedIcon sx={{ color: "#e11d48", fontSize: 20 }} />

        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            noWrap
            sx={{
              fontWeight: 800,
              fontSize: 13,
            }}
          >
            {title}
          </Typography>

          <Typography
            noWrap
            sx={{
              color: "text.secondary",
              fontSize: 12,
              mt: 0.3,
            }}
          >
            indexa / Clientes / ACME Servicios / Fiscal
          </Typography>
        </Box>

        <Chip
          size="small"
          label={score}
          sx={{
            bgcolor: "#dcfce7",
            color: "#15803d",
            fontSize: 11,
          }}
        />
      </Stack>
    </Box>
  );
}

async function safeReadError(response: Response): Promise<string | null> {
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