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
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { Navigate, Link as RouterLink, useNavigate } from "react-router-dom";
import brandLogo from "../assets/pharmalaunch-logo.jpg";
import { useAuth } from "../context/AuthContext";

export default function AdminLoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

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
      await login(username.trim(), password);
      navigate("/admin/dashboard", { replace: true });
    } catch (err) {
      setError(err.response?.data?.detail || "Invalid credentials. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 6, md: 10 } }}>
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
            component="img"
            src={brandLogo}
            alt="PharmaLaunch Careers"
            sx={{ height: 76, width: "auto", objectFit: "contain", mb: 0.5 }}
          />
          <Typography variant="h5" color="text.primary" fontWeight={700}>
            Admin Portal Sign In
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Sign in with your PharmaLaunch Careers administrator account to manage registered candidates.
          </Typography>
        </Stack>

        {error && (
          <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setError("")}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit} noValidate>
          <Stack spacing={2.5}>
            <TextField
              required
              label="Username or Email"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoFocus
            />
            <TextField
              required
              label="Password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label="toggle password visibility"
                      onClick={() => setShowPassword((prev) => !prev)}
                      edge="end"
                    >
                      {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />

            <Box sx={{ display: "flex", justifyContent: "flex-end", mt: -1 }}>
              <Link
                component={RouterLink}
                to="/admin/forgot-password"
                variant="body2"
                underline="hover"
                sx={{ fontWeight: 600, color: "primary.main" }}
              >
                Forgot Password?
              </Link>
            </Box>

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
              {submitting ? <CircularProgress size={22} color="inherit" /> : "Sign In to Dashboard"}
            </Button>
          </Stack>
        </Box>
      </Paper>
    </Container>
  );
}
