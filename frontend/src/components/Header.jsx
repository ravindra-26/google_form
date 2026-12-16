import { useState } from "react";
import {
  AppBar,
  Avatar,
  Box,
  Button,
  Container,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Toolbar,
  Typography,
} from "@mui/material";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import AssignmentIndIcon from "@mui/icons-material/AssignmentInd";
import DashboardIcon from "@mui/icons-material/Dashboard";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import LockResetIcon from "@mui/icons-material/LockReset";
import LogoutIcon from "@mui/icons-material/Logout";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import MenuIcon from "@mui/icons-material/Menu";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import brandIcon from "../assets/pharmalaunch-icon.png";
import { useAuth } from "../context/AuthContext";

const CONSULTANCY_NAME =
  import.meta.env.VITE_CONSULTANCY_NAME || "PharmaLaunch Careers";

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { admin, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountAnchor, setAccountAnchor] = useState(null);

  const handleLogout = () => {
    setAccountAnchor(null);
    logout();
    setMobileOpen(false);
    navigate("/admin/login");
  };

  const handleNavigate = (path) => {
    setAccountAnchor(null);
    setMobileOpen(false);
    navigate(path);
  };

  const isAdminRoute = location.pathname.startsWith("/admin");

  return (
    <>
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          background: "linear-gradient(90deg, #1E3A8A 0%, #1D4ED8 55%, #6D28D9 100%)",
          borderBottom: "1px solid rgba(255,255,255,0.16)",
          boxShadow: "0 4px 20px rgba(30, 58, 138, 0.18)",
        }}
      >
        <Container maxWidth="xl">
          <Toolbar disableGutters sx={{ minHeight: { xs: 70, sm: 78 }, justifyContent: "space-between" }}>
            <Box
              component={RouterLink}
              to="/"
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.75,
                textDecoration: "none",
                color: "inherit",
              }}
            >
              <Box
                sx={{
                  width: { xs: 44, sm: 50 },
                  height: { xs: 44, sm: 50 },
                  borderRadius: "12px",
                  bgcolor: "#FFFFFF",
                  p: 0.5,
                  boxShadow: "0 4px 12px rgba(15, 23, 42, 0.18)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  overflow: "hidden",
                }}
              >
                <Box
                  component="img"
                  src={brandIcon}
                  alt={`${CONSULTANCY_NAME} Logo`}
                  sx={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    display: "block",
                  }}
                />
              </Box>
              <Box>
                <Typography
                  variant="h6"
                  sx={{
                    fontWeight: 800,
                    lineHeight: 1.15,
                    letterSpacing: "-0.02em",
                    fontSize: { xs: "1.08rem", sm: "1.3rem" },
                    color: "#FFFFFF",
                  }}
                >
                  {CONSULTANCY_NAME}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    color: "rgba(255,255,255,0.86)",
                    fontWeight: 500,
                    letterSpacing: "0.02em",
                    display: "block",
                    mt: 0.2,
                  }}
                >
                  Pharmaceutical & Life Sciences Recruitment Portal
                </Typography>
              </Box>
            </Box>

            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ display: { xs: "none", md: "flex" } }}>
              <Button
                component={RouterLink}
                to="/"
                startIcon={<AssignmentIndIcon />}
                sx={{
                  color: "#FFFFFF",
                  bgcolor: !isAdminRoute ? "rgba(255,255,255,0.18)" : "transparent",
                  "&:hover": { bgcolor: "rgba(255,255,255,0.24)" },
                }}
              >
                Candidate Registration
              </Button>

              {isAuthenticated ? (
                <>
                  <Button
                    component={RouterLink}
                    to="/admin/dashboard"
                    startIcon={<DashboardIcon />}
                    sx={{
                      color: "#FFFFFF",
                      bgcolor: location.pathname === "/admin/dashboard" ? "rgba(255,255,255,0.18)" : "transparent",
                      "&:hover": { bgcolor: "rgba(255,255,255,0.24)" },
                    }}
                  >
                    Dashboard
                  </Button>

                  <Button
                    component={RouterLink}
                    to="/admin/users"
                    startIcon={<ManageAccountsIcon />}
                    sx={{
                      color: "#FFFFFF",
                      bgcolor: location.pathname === "/admin/users" ? "rgba(255,255,255,0.18)" : "transparent",
                      "&:hover": { bgcolor: "rgba(255,255,255,0.24)" },
                    }}
                  >
                    Admin Management
                  </Button>

                  <Button
                    onClick={(e) => setAccountAnchor(e.currentTarget)}
                    endIcon={<KeyboardArrowDownIcon />}
                    sx={{
                      color: "#FFFFFF",
                      border: "1px solid rgba(255,255,255,0.38)",
                      bgcolor:
                        location.pathname === "/admin/profile" ||
                        location.pathname === "/admin/change-password"
                          ? "rgba(255,255,255,0.18)"
                          : "rgba(255,255,255,0.08)",
                      "&:hover": { bgcolor: "rgba(255,255,255,0.2)" },
                    }}
                  >
                    <Avatar
                      sx={{
                        width: 24,
                        height: 24,
                        mr: 1,
                        fontSize: "0.75rem",
                        fontWeight: 700,
                        bgcolor: "#DDD6FE",
                        color: "#1E3A8A",
                      }}
                    >
                      {(admin?.username || "A").slice(0, 1).toUpperCase()}
                    </Avatar>
                    {admin?.username || "Admin"}
                  </Button>

                  <Menu
                    anchorEl={accountAnchor}
                    open={Boolean(accountAnchor)}
                    onClose={() => setAccountAnchor(null)}
                    transformOrigin={{ horizontal: "right", vertical: "top" }}
                    anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
                  >
                    <Box sx={{ px: 2, py: 1 }}>
                      <Typography variant="subtitle2" fontWeight={700}>
                        {admin?.username}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {admin?.email}
                      </Typography>
                    </Box>
                    <Divider />
                    <MenuItem onClick={() => handleNavigate("/admin/profile")}>
                      <ListItemIcon><AccountCircleIcon fontSize="small" color="primary" /></ListItemIcon>
                      Admin Profile
                    </MenuItem>
                    <MenuItem onClick={() => handleNavigate("/admin/change-password")}>
                      <ListItemIcon><LockResetIcon fontSize="small" color="secondary" /></ListItemIcon>
                      Change Password
                    </MenuItem>
                    <MenuItem onClick={() => handleNavigate("/admin/users")}>
                      <ListItemIcon><ManageAccountsIcon fontSize="small" color="primary" /></ListItemIcon>
                      Admin Management
                    </MenuItem>
                    <Divider />
                    <MenuItem onClick={handleLogout} sx={{ color: "error.main" }}>
                      <ListItemIcon><LogoutIcon fontSize="small" color="error" /></ListItemIcon>
                      Logout
                    </MenuItem>
                  </Menu>
                </>
              ) : (
                <Button
                  component={RouterLink}
                  to="/admin/login"
                  variant="outlined"
                  startIcon={<AdminPanelSettingsIcon />}
                  sx={{
                    color: "#FFFFFF",
                    borderColor: "rgba(255,255,255,0.45)",
                    bgcolor: isAdminRoute ? "rgba(255,255,255,0.18)" : "transparent",
                    "&:hover": { borderColor: "#FFFFFF", bgcolor: "rgba(255,255,255,0.16)" },
                  }}
                >
                  Admin Login
                </Button>
              )}
            </Stack>

            <IconButton
              color="inherit"
              aria-label="open navigation menu"
              onClick={() => setMobileOpen(true)}
              sx={{ display: { xs: "inline-flex", md: "none" } }}
            >
              <MenuIcon />
            </IconButton>
          </Toolbar>
        </Container>
      </AppBar>

      <Drawer anchor="right" open={mobileOpen} onClose={() => setMobileOpen(false)}>
        <Box sx={{ width: 270, p: 2 }}>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.5, px: 1 }}>
            <Box
              component="img"
              src={brandIcon}
              alt={CONSULTANCY_NAME}
              sx={{ width: 32, height: 32, borderRadius: "8px", objectFit: "contain" }}
            />
            <Typography variant="subtitle1" fontWeight={700} color="primary.dark">
              {CONSULTANCY_NAME}
            </Typography>
          </Stack>
          <List>
            <ListItemButton component={RouterLink} to="/" onClick={() => setMobileOpen(false)}>
              <ListItemIcon><AssignmentIndIcon color="primary" /></ListItemIcon>
              <ListItemText primary="Candidate Registration" />
            </ListItemButton>
            {isAuthenticated ? (
              <>
                <ListItemButton onClick={() => handleNavigate("/admin/dashboard")}>
                  <ListItemIcon><DashboardIcon color="primary" /></ListItemIcon>
                  <ListItemText primary="Admin Dashboard" />
                </ListItemButton>
                <ListItemButton onClick={() => handleNavigate("/admin/profile")}>
                  <ListItemIcon><AccountCircleIcon color="primary" /></ListItemIcon>
                  <ListItemText primary="Admin Profile" />
                </ListItemButton>
                <ListItemButton onClick={() => handleNavigate("/admin/change-password")}>
                  <ListItemIcon><LockResetIcon color="secondary" /></ListItemIcon>
                  <ListItemText primary="Change Password" />
                </ListItemButton>
                <ListItemButton onClick={() => handleNavigate("/admin/users")}>
                  <ListItemIcon><ManageAccountsIcon color="secondary" /></ListItemIcon>
                  <ListItemText primary="Admin Management" />
                </ListItemButton>
                <Divider sx={{ my: 1 }} />
                <ListItemButton onClick={handleLogout}>
                  <ListItemIcon><LogoutIcon color="error" /></ListItemIcon>
                  <ListItemText primary="Logout" />
                </ListItemButton>
              </>
            ) : (
              <ListItemButton component={RouterLink} to="/admin/login" onClick={() => setMobileOpen(false)}>
                <ListItemIcon><AdminPanelSettingsIcon color="secondary" /></ListItemIcon>
                <ListItemText primary="Admin Login" />
              </ListItemButton>
            )}
          </List>
        </Box>
      </Drawer>
    </>
  );
}
