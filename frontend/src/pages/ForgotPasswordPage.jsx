import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Link,
  Paper,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { Link as RouterLink } from "react-router-dom";
import brandIcon from "../assets/pharmalaunch-icon.png";
import { forgotAdminPassword } from "../api/client";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "info" });

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMsg("");
    setResult(null);

    const trimmed = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(trimmed)) {
      setEmailError("Please enter a valid registered email address.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await forgotAdminPassword({ email: trimmed });
      setResult(data);
      setSnackbar({
        open: true,
        message: "Password reset request processed.",
        severity: "success",
      });
    } catch (err) {
      const detail = err.response?.data?.detail || "Unable to process password reset request.";
      setErrorMsg(detail);
      setSnackbar({ open: true, message: detail, severity: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const getResetPath = (url) => {
    try {
      const parsed = new URL(url);
      return `${parsed.pathname}${parsed.search}`;
    } catch {
      return url;
    }
  };

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 6, md: 9 } }}>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 3, sm: 5 },
          borderRadius: 3,
          border: "1px solid #E2E8F0",
          boxShadow: "0 16px 40px rgba(30, 58, 138, 0.08)",
        }}
      >
        <Stack spacing={1.5} alignItems="center" textAlign="center" sx={{ mb: 3 }}>
          <Box
            sx={{
              width: 56,
              height: 56,
              borderRadius: "14px",
              bgcolor: "#FFFFFF",
              p: 0.7,
              border: "1px solid #E2E8F0",
              boxShadow: "0 6px 16px rgba(29, 78, 216, 0.12)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Box
              component="img"
              src={brandIcon}
              alt="PharmaLaunch Careers Logo"
              sx={{ width: "100%", height: "100%", objectFit: "contain" }}
            />
          </Box>
          <Typography variant="h5" fontWeight={700} color="text.primary">
            Forgot Password
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Enter your registered administrator email address to receive a single-use password reset link.
          </Typography>
        </Stack>

        {errorMsg && (
          <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setErrorMsg("")}>
            {errorMsg}
          </Alert>
        )}

        {result && (
          <Alert severity="success" sx={{ mb: 2.5 }}>
            {result.message}
            {result.dev_reset_url && (
              <Box sx={{ mt: 1.5 }}>
                <Typography variant="caption" display="block" fontWeight={700}>
                  Development Mode Reset Link (SMTP disabled):
                </Typography>
                <Link
                  component={RouterLink}
                  to={getResetPath(result.dev_reset_url)}
                  sx={{ wordBreak: "break-all", fontWeight: 600 }}
                >
                  Click here to reset password
                </Link>
              </Box>
            )}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit} noValidate>
          <Stack spacing={2.5}>
            <TextField
              required
              label="Registered Email Address"
              type="email"
              placeholder="admin@pharmatalent.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError("");
              }}
              error={Boolean(emailError)}
              helperText={emailError}
              autoFocus
            />

            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={submitting}
              sx={{
                py: 1.3,
                background: "linear-gradient(90deg, #1D4ED8 0%, #6D28D9 100%)",
              }}
            >
              {submitting ? <CircularProgress size={22} color="inherit" /> : "Send Reset Link"}
            </Button>

            <Box sx={{ textAlign: "center" }}>
              <Button
                component={RouterLink}
                to="/admin/login"
                startIcon={<ArrowBackIcon />}
                size="small"
              >
                Back to Admin Sign In
              </Button>
            </Box>
          </Stack>
        </Box>
      </Paper>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4500}
        onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
          severity={snackbar.severity}
          variant="filled"
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Container>
  );
}
