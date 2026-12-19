import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  IconButton,
  InputAdornment,
  Link,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import VerifiedUserOutlinedIcon from "@mui/icons-material/VerifiedUserOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { Navigate, Link as RouterLink, useNavigate } from "react-router-dom";
import brandIcon from "../assets/pharmalaunch-icon.png";
import { useAuth } from "../context/AuthContext";

const CONSULTANCY_NAME =
  import.meta.env.VITE_CONSULTANCY_NAME || "PharmaLaunch Careers";

const saasFieldSx = {
  "& .MuiOutlinedInput-root": {
    height: 44,
    borderRadius: "10px",
    bgcolor: "#FFFFFF",
    fontSize: "0.92rem",
    transition: "border-color 0.15s ease, box-shadow 0.15s ease",
    "& fieldset": {
      borderColor: "#CBD5E1",
      borderWidth: "1px",
    },
    "&:hover fieldset": {
      borderColor: "#94A3B8",
    },
    "&.Mui-focused fieldset": {
      borderColor: "#0D9488",
      borderWidth: "1.5px",
    },
    "&.Mui-focused": {
      boxShadow: "0 0 0 3px rgba(13, 148, 136, 0.16)",
    },
  },
  "& .MuiOutlinedInput-input": {
    py: 0,
    height: "44px",
    boxSizing: "border-box",
    color: "#0F172A",
    "&::placeholder": {
      color: "#94A3B8",
      opacity: 1,
    },
    "&:-webkit-autofill": {
      WebkitBoxShadow: "0 0 0 100px #FFFFFF inset",
      WebkitTextFillColor: "#0F172A",
      caretColor: "#0F172A",
      borderRadius: "10px",
    },
  },
};

export default function AdminLoginPage() {
  const { isAuthenticated, login, verifyMfa } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // MFA Step state
  const [mfaChallenge, setMfaChallenge] = useState(null);
  const [otpCode, setOtpCode] = useState("");

  if (isAuthenticated) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!username.trim() || !password) {
      setError("Please enter both username and password.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await login(username.trim(), password);
      if (result.mfa_required) {
        setMfaChallenge(result);
        setOtpCode("");
      } else {
        navigate("/admin/dashboard", { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.detail || "Invalid credentials. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyMfa = async (event) => {
    event.preventDefault();
    setError("");
    const cleanedOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setSubmitting(true);
    try {
      await verifyMfa(mfaChallenge.mfa_challenge_token, cleanedOtp);
      navigate("/admin/dashboard", { replace: true });
    } catch (err) {
      setError(err.response?.data?.detail || "Invalid or expired verification code.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box
      sx={{
        flex: 1,
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        py: { xs: 2, sm: 2.5 },
        px: 2,
        overflow: "hidden",
        position: "relative",
        background:
          "radial-gradient(circle at 15% 20%, rgba(94, 234, 212, 0.42) 0%, transparent 48%), radial-gradient(circle at 85% 80%, rgba(56, 189, 248, 0.34) 0%, transparent 48%), linear-gradient(135deg, #0F766E 0%, #0E7490 48%, #1E3A8A 100%)",
      }}
    >
      <Container maxWidth={false} sx={{ maxWidth: "450px", px: "0 !important" }}>
        <Paper
          elevation={0}
          sx={{
            borderRadius: "20px",
            bgcolor: "rgba(255, 255, 255, 0.94)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(255, 255, 255, 0.45)",
            boxShadow:
              "0 24px 56px -12px rgba(2, 6, 23, 0.42), 0 4px 16px rgba(13, 148, 136, 0.16)",
            overflow: "hidden",
          }}
        >
          {/* Brand Header Band matching Header.jsx */}
          <Box
            sx={{
              px: { xs: 3, sm: 3.5 },
              pt: 2.5,
              pb: 2,
              textAlign: "center",
              background:
                "linear-gradient(135deg, rgba(240, 253, 250, 0.9) 0%, rgba(239, 246, 255, 0.92) 65%, rgba(245, 243, 255, 0.9) 100%)",
              borderBottom: "1px solid #E2E8F0",
            }}
          >
            <Stack spacing={1} alignItems="center">
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box
                  sx={{
                    width: 44,
                    height: 44,
                    borderRadius: "12px",
                    bgcolor: "#FFFFFF",
                    p: 0.5,
                    border: "1px solid #E2E8F0",
                    boxShadow: "0 6px 16px rgba(15, 118, 110, 0.16)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Box
                    component="img"
                    src={brandIcon}
                    alt={`${CONSULTANCY_NAME} Logo`}
                    sx={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
                  />
                </Box>
                <Box sx={{ textAlign: "left" }}>
                  <Typography
                    variant="subtitle1"
                    sx={{
                      fontWeight: 800,
                      lineHeight: 1.15,
                      letterSpacing: "-0.02em",
                      color: "#1E3A8A",
                      fontSize: "1.02rem",
                    }}
                  >
                    {CONSULTANCY_NAME}
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{
                      color: "#64748B",
                      fontWeight: 600,
                      fontSize: "0.72rem",
                      display: "block",
                    }}
                  >
                    Recruitment &amp; Admin Portal
                  </Typography>
                </Box>
              </Stack>

              <Box sx={{ pt: 0.25 }}>
                <Typography
                  variant="h5"
                  sx={{
                    fontWeight: 800,
                    fontSize: { xs: "1.25rem", sm: "1.35rem" },
                    letterSpacing: "-0.02em",
                    color: "#0F172A",
                  }}
                >
                  {mfaChallenge ? "Owner MFA Verification" : "Admin Portal Sign In"}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ color: "#64748B", mt: 0.35, fontSize: "0.83rem", lineHeight: 1.4 }}
                >
                  {mfaChallenge
                    ? `Enter the 6-digit verification code sent to ${mfaChallenge.email_hint}`
                    : "Sign in with your PharmaLaunch Careers account to manage registered candidates."}
                </Typography>
              </Box>
            </Stack>
          </Box>

          {/* Form Body */}
          <Box sx={{ px: { xs: 3, sm: 3.5 }, py: 2.5 }}>
            {error && (
              <Alert
                severity="error"
                sx={{ mb: 2.5, borderRadius: "10px" }}
                onClose={() => setError("")}
              >
                {error}
              </Alert>
            )}

            {mfaChallenge ? (
              <Box component="form" onSubmit={handleVerifyMfa} noValidate>
                <Stack spacing={2.5}>
                  {mfaChallenge.dev_mfa_code && (
                    <Alert severity="info" sx={{ borderRadius: "10px" }}>
                      <strong>Development Mode Code:</strong>{" "}
                      <span style={{ fontFamily: "monospace", fontWeight: 700 }}>
                        {mfaChallenge.dev_mfa_code}
                      </span>
                    </Alert>
                  )}

                  <Box>
                    <Typography
                      component="label"
                      htmlFor="login-mfa-otp"
                      sx={{
                        display: "block",
                        mb: 0.75,
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        color: "#1E293B",
                      }}
                    >
                      6-Digit Verification Code{" "}
                      <Box component="span" sx={{ color: "#DC2626" }}>
                        *
                      </Box>
                    </Typography>
                    <TextField
                      id="login-mfa-otp"
                      required
                      hiddenLabel
                      placeholder="Enter 6-digit code"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      inputProps={{ maxLength: 6 }}
                      autoFocus
                      sx={saasFieldSx}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <VerifiedUserOutlinedIcon fontSize="small" sx={{ color: "#64748B" }} />
                          </InputAdornment>
                        ),
                      }}
                    />
                  </Box>

                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={submitting}
                    startIcon={!submitting && <VerifiedUserOutlinedIcon />}
                    sx={{
                      height: 48,
                      borderRadius: "10px",
                      fontWeight: 600,
                      fontSize: "0.95rem",
                      background: "linear-gradient(90deg, #1D4ED8 0%, #4F46E5 55%, #6D28D9 100%)",
                      boxShadow: "0 8px 20px -4px rgba(29, 78, 216, 0.35)",
                      "&:hover": {
                        background: "linear-gradient(90deg, #1E40AF 0%, #4338CA 55%, #5B21B6 100%)",
                        boxShadow: "0 10px 24px -4px rgba(29, 78, 216, 0.42)",
                      },
                    }}
                  >
                    {submitting ? (
                      <CircularProgress size={22} color="inherit" />
                    ) : (
                      "Verify & Sign In"
                    )}
                  </Button>

                  <Button
                    type="button"
                    size="small"
                    startIcon={<ArrowBackRoundedIcon />}
                    onClick={() => {
                      setMfaChallenge(null);
                      setError("");
                    }}
                    sx={{ color: "#475569", alignSelf: "center" }}
                  >
                    Back to Sign In
                  </Button>
                </Stack>
              </Box>
            ) : (
              <Box component="form" onSubmit={handleSubmit} noValidate>
                <Stack spacing={1.75}>
                  <Box>
                    <Typography
                      component="label"
                      htmlFor="login-username"
                      sx={{
                        display: "block",
                        mb: 0.6,
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        color: "#1E293B",
                      }}
                    >
                      Username or Email{" "}
                      <Box component="span" sx={{ color: "#DC2626" }}>
                        *
                      </Box>
                    </Typography>
                    <TextField
                      id="login-username"
                      required
                      hiddenLabel
                      placeholder="Enter your username or email"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      autoFocus
                      sx={saasFieldSx}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <PersonOutlineOutlinedIcon fontSize="small" sx={{ color: "#64748B" }} />
                          </InputAdornment>
                        ),
                      }}
                    />
                  </Box>

                  <Box>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      sx={{ mb: 0.6 }}
                    >
                      <Typography
                        component="label"
                        htmlFor="login-password"
                        sx={{
                          fontSize: "0.82rem",
                          fontWeight: 600,
                          color: "#1E293B",
                        }}
                      >
                        Password{" "}
                        <Box component="span" sx={{ color: "#DC2626" }}>
                          *
                        </Box>
                      </Typography>

                      <Link
                        component={RouterLink}
                        to="/admin/forgot-password"
                        variant="caption"
                        underline="hover"
                        sx={{
                          fontWeight: 600,
                          fontSize: "0.78rem",
                          color: "#1D4ED8",
                        }}
                      >
                        Forgot Password?
                      </Link>
                    </Stack>

                    <TextField
                      id="login-password"
                      required
                      hiddenLabel
                      placeholder="Enter your password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      sx={saasFieldSx}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <LockOutlinedIcon fontSize="small" sx={{ color: "#64748B" }} />
                          </InputAdornment>
                        ),
                        endAdornment: (
                          <InputAdornment position="end" sx={{ mr: -0.5 }}>
                            <IconButton
                              aria-label="toggle password visibility"
                              onClick={() => setShowPassword((prev) => !prev)}
                              edge="end"
                              size="small"
                              sx={{
                                color: "#64748B",
                                borderRadius: "8px",
                                "&:hover": { bgcolor: "#EFF6FF", color: "#1D4ED8" },
                              }}
                            >
                              {showPassword ? (
                                <VisibilityOffOutlinedIcon fontSize="small" />
                              ) : (
                                <VisibilityOutlinedIcon fontSize="small" />
                              )}
                            </IconButton>
                          </InputAdornment>
                        ),
                      }}
                    />
                  </Box>

                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={submitting}
                    sx={{
                      mt: 0.5,
                      height: 44,
                      borderRadius: "10px",
                      fontWeight: 600,
                      fontSize: "0.94rem",
                      background: "linear-gradient(90deg, #0D9488 0%, #0891B2 48%, #1D4ED8 100%)",
                      boxShadow: "0 8px 20px -4px rgba(13, 148, 136, 0.35)",
                      transition: "all 0.15s ease",
                      "&:hover": {
                        background: "linear-gradient(90deg, #0F766E 0%, #0E7490 48%, #1E40AF 100%)",
                        boxShadow: "0 10px 24px -4px rgba(13, 148, 136, 0.45)",
                      },
                      "&.Mui-disabled": {
                        background: "#93C5FD",
                        color: "#FFFFFF",
                        boxShadow: "none",
                      },
                    }}
                  >
                    {submitting ? (
                      <CircularProgress size={22} color="inherit" />
                    ) : (
                      "Sign In to Dashboard"
                    )}
                  </Button>
                </Stack>
              </Box>
            )}
          </Box>

          {/* Subtle Security Footer */}
          <Box
            sx={{
              px: { xs: 3, sm: 3.5 },
              py: 1.4,
              bgcolor: "rgba(248, 250, 252, 0.9)",
              borderTop: "1px solid #E2E8F0",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 0.75,
            }}
          >
            <ShieldOutlinedIcon sx={{ fontSize: 15, color: "#64748B" }} />
            <Typography variant="caption" sx={{ color: "#64748B", fontWeight: 500 }}>
              Protected by Argon2id &amp; Role-Based Access Control
            </Typography>
          </Box>
        </Paper>
      </Container>
    </Box>
  );
}
