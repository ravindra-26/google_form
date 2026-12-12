import { Box, Container, Divider, Typography } from "@mui/material";

const CONSULTANCY_NAME =
  import.meta.env.VITE_CONSULTANCY_NAME || "PharmaLaunch Careers";

export default function Footer() {
  return (
    <Box component="footer" sx={{ mt: "auto", bgcolor: "#FFFFFF", borderTop: "1px solid #E2E8F0", py: 3 }}>
      <Container maxWidth="xl">
        <Divider sx={{ mb: 2, display: "none" }} />
        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            justifyContent: "space-between",
            alignItems: "center",
            gap: 1,
          }}
        >
          <Typography variant="body2" color="text.secondary">
            © {new Date().getFullYear()} {CONSULTANCY_NAME}. Specialized Pharmaceutical & Healthcare Recruitment.
          </Typography>
          <Typography variant="caption" color="text.secondary">
            All candidate data and resumes are handled confidentially.
          </Typography>
        </Box>
      </Container>
    </Box>
  );
}
