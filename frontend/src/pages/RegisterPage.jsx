import { Box, Chip, Container, Stack, Typography } from "@mui/material";
import VerifiedUserIcon from "@mui/icons-material/VerifiedUser";
import LocalHospitalIcon from "@mui/icons-material/LocalHospital";
import CandidateForm from "../components/CandidateForm";

export default function RegisterPage() {
  return (
    <Box>
      <Box
        sx={{
          background: "linear-gradient(135deg, #1E3A8A 0%, #3730A3 55%, #6D28D9 100%)",
          color: "#FFFFFF",
          py: { xs: 5, md: 7 },
          mb: { xs: -4, md: -5 },
          pb: { xs: 8, md: 10 },
        }}
      >
        <Container maxWidth="lg">
          <Stack spacing={2} alignItems={{ xs: "flex-start", md: "center" }} textAlign={{ xs: "left", md: "center" }}>
            <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
              <Chip
                icon={<LocalHospitalIcon sx={{ color: "#FFFFFF !important" }} />}
                label="Pharmaceutical & Life Sciences Careers"
                sx={{
                  bgcolor: "rgba(255,255,255,0.16)",
                  color: "#FFFFFF",
                  fontWeight: 600,
                }}
              />
              <Chip
                icon={<VerifiedUserIcon sx={{ color: "#DDD6FE !important" }} />}
                label="Direct Recruiter Screening"
                sx={{
                  bgcolor: "rgba(109, 40, 217, 0.35)",
                  color: "#FFFFFF",
                  fontWeight: 600,
                }}
              />
            </Stack>

            <Typography variant="h3" sx={{ fontWeight: 800, fontSize: { xs: "1.9rem", md: "2.6rem" }, letterSpacing: "-0.02em" }}>
              Launch Your Pharmaceutical Career
            </Typography>
            <Typography
              variant="body1"
              sx={{ color: "rgba(255,255,255,0.9)", maxWidth: 700, fontSize: { xs: "0.95rem", md: "1.05rem" } }}
            >
              Submit your candidate registration and PDF resume to connect with leading pharmaceutical manufacturing, Quality Control (QC), Quality Assurance (QA), R&D, and regulatory affairs employers.
            </Typography>
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ pb: 7 }}>
        <CandidateForm />
      </Container>
    </Box>
  );
}
