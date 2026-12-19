import { Alert, Box, Button, CircularProgress, Container, Paper, Typography } from "@mui/material";
import LockPersonIcon from "@mui/icons-material/LockPerson";
import { Link as RouterLink, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children, allowedRoles }) {
  const { admin, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "60vh" }}>
        <CircularProgress color="primary" />
      </Box>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(admin?.role)) {
    return (
      <Container maxWidth="sm" sx={{ py: 8 }}>
        <Paper
          elevation={0}
          sx={{ p: 4, borderRadius: 3, border: "1px solid #FECACA", textAlign: "center" }}
        >
          <LockPersonIcon sx={{ fontSize: 56, color: "error.main", mb: 1.5 }} />
          <Typography variant="h5" fontWeight={700} gutterBottom>
            Access Denied — Owner Only
          </Typography>
          <Alert severity="warning" sx={{ mb: 3, textAlign: "left" }}>
            Your current role (<strong>{admin?.role}</strong>) does not have permission to access Owner Security &amp; Admin Management controls.
          </Alert>
          <Button component={RouterLink} to="/admin/dashboard" variant="contained">
            Return to Dashboard
          </Button>
        </Paper>
      </Container>
    );
  }

  return children;
}
