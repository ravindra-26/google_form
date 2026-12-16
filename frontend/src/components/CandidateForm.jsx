import { useRef, useState } from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Grid2 as Grid,
  InputLabel,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import BusinessCenterIcon from "@mui/icons-material/BusinessCenter";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import DescriptionIcon from "@mui/icons-material/Description";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import SendIcon from "@mui/icons-material/Send";
import WorkOutlineIcon from "@mui/icons-material/WorkOutline";
import { registerCandidate } from "../api/client";
import EmploymentSection, {
  createEmptyEmployment,
  serializeEmploymentsForApi,
  validateEmploymentList,
} from "./EmploymentSection";

const MAX_RESUME_BYTES = 5 * 1024 * 1024;

export const QUALIFICATION_OPTIONS = [
  "B.Sc",
  "M.Sc",
  "B.Pharm",
  "M.Pharm",
  "D.Pharm",
  "B.Com",
  "BBA",
  "BCA",
  "B.Tech",
  "MBA",
  "Other",
];

export const PASSED_OUT_YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020];

export const PHARMA_JOB_ROLES = [
  "Quality Control (QC)",
  "Quality Assurance (QA)",
  "Production / Manufacturing",
  "Regulatory Affairs",
  "Pharmacovigilance",
  "Clinical Research Associate (CRA)",
  "R&D / Formulation Development",
  "Medical Coding",
  "Medical Representative / Pharma Sales",
  "Microbiology Analyst",
  "Supply Chain & Warehouse",
  "HR / Admin / Operations",
];

export const PHARMA_LOCATIONS = [
  "Hyderabad",
  "Bengaluru",
  "Pune",
  "Ahmedabad",
  "Mumbai",
  "Chennai",
  "Baddi",
  "Visakhapatnam",
  "Vadodara",
  "Delhi NCR",
  "Any Location",
];

export const NOTICE_PERIOD_OPTIONS = [
  "Immediate",
  "15 Days",
  "30 Days",
  "45 Days",
  "60 Days",
  "90 Days",
];

const INITIAL_FORM = {
  full_name: "",
  mobile_number: "",
  whatsapp_number: "",
  email: "",
  current_location: "",
  date_of_birth: "",
  qualification: "",
  custom_qualification: "",
  specialization: "",
  college_name: "",
  university_name: "",
  passed_out_year: "",
  percentage: "",
  experience_level: "Fresher",
  total_experience: "0 Years",
  interested_job_role: "",
  preferred_job_location: "",
  expected_salary: "",
  notice_period: "Immediate",
};

const MOBILE_REGEX = /^[6-9]\d{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeTenDigits(val) {
  let digits = val.replace(/[\s\-()]/g, "");
  if (digits.startsWith("+91") && digits.length === 13) digits = digits.slice(3);
  else if (digits.startsWith("91") && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith("0") && digits.length === 11) digits = digits.slice(1);
  return digits;
}

function SectionHeading({ icon, title, subtitle }) {
  return (
    <Box sx={{ mb: 2.5 }}>
      <Stack direction="row" spacing={1.25} alignItems="center">
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: "10px",
            background: "linear-gradient(135deg, #EFF6FF 0%, #F3E8FF 100%)",
            color: "primary.main",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {icon}
        </Box>
        <Box>
          <Typography variant="h6" color="text.primary">
            {title}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {subtitle}
          </Typography>
        </Box>
      </Stack>
      <Divider sx={{ mt: 1.5 }} />
    </Box>
  );
}

export default function CandidateForm() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [employments, setEmployments] = useState([]);
  const [employmentErrors, setEmploymentErrors] = useState([]);
  const [sameAsMobile, setSameAsMobile] = useState(false);
  const [resumeFile, setResumeFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submissionResult, setSubmissionResult] = useState(null);
  const fileInputRef = useRef(null);

  const handleFieldChange = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === "mobile_number" && sameAsMobile) {
        next.whatsapp_number = value;
      }
      if (field === "experience_level") {
        if (value === "Fresher") {
          next.total_experience = "0 Years";
          next.notice_period = "Immediate";
          setEmployments([]);
          setEmploymentErrors([]);
        } else {
          if (prev.total_experience === "0 Years") {
            next.total_experience = "";
          }
          setEmployments((curr) => (curr.length > 0 ? curr : [createEmptyEmployment()]));
        }
      }
      return next;
    });
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const handleClearEmploymentError = (index, field, overrideErrors = null) => {
    setEmploymentErrors((prev) => {
      const copy = [...prev];
      if (field === "__validate__" && overrideErrors) {
        copy[index] = overrideErrors;
      } else if (copy[index]?.[field]) {
        copy[index] = { ...copy[index], [field]: "" };
      }
      return copy;
    });
  };

  const handleSameAsMobile = (event) => {
    const checked = event.target.checked;
    setSameAsMobile(checked);
    if (checked) {
      setForm((prev) => ({ ...prev, whatsapp_number: prev.mobile_number }));
      setErrors((prev) => ({ ...prev, whatsapp_number: "" }));
    }
  };

  const validateAndAttachFile = (file) => {
    if (!file) return;
    const isPdfName = file.name.toLowerCase().endsWith(".pdf");
    const isPdfType = file.type === "application/pdf" || file.type === "";

    if (!isPdfName || !isPdfType) {
      setErrors((prev) => ({
        ...prev,
        resume: "Only PDF format (.pdf) resumes are accepted.",
      }));
      return;
    }

    if (file.size === 0) {
      setErrors((prev) => ({
        ...prev,
        resume: "The selected PDF file is empty.",
      }));
      return;
    }

    if (file.size > MAX_RESUME_BYTES) {
      setErrors((prev) => ({
        ...prev,
        resume: "File size exceeds 5 MB limit. Please upload a smaller PDF.",
      }));
      return;
    }

    setResumeFile(file);
    setErrors((prev) => ({ ...prev, resume: "" }));
  };

  const handleFileDrop = (event) => {
    event.preventDefault();
    const droppedFile = event.dataTransfer.files?.[0];
    validateAndAttachFile(droppedFile);
  };

  const validateForm = () => {
    const newErrors = {};

    if (!form.full_name.trim() || form.full_name.trim().length < 2) {
      newErrors.full_name = "Full name is required (min 2 characters).";
    }

    const mobileDigits = normalizeTenDigits(form.mobile_number);
    if (!MOBILE_REGEX.test(mobileDigits)) {
      newErrors.mobile_number = "Enter a valid 10-digit mobile number starting with 6-9.";
    }

    const whatsappDigits = normalizeTenDigits(form.whatsapp_number);
    if (!MOBILE_REGEX.test(whatsappDigits)) {
      newErrors.whatsapp_number = "Enter a valid 10-digit WhatsApp number starting with 6-9.";
    }

    if (!EMAIL_REGEX.test(form.email.trim())) {
      newErrors.email = "Enter a valid email address.";
    }

    if (!form.current_location.trim()) {
      newErrors.current_location = "Current location is required.";
    }

    if (!form.date_of_birth) {
      newErrors.date_of_birth = "Date of birth is required.";
    } else {
      const dob = new Date(form.date_of_birth);
      const today = new Date();
      let age = today.getFullYear() - dob.getFullYear();
      const monthDiff = today.getMonth() - dob.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
        age--;
      }
      if (Number.isNaN(age) || age < 18 || age > 70) {
        newErrors.date_of_birth = "Candidate age must be between 18 and 70 years.";
      }
    }

    const finalQualification =
      form.qualification === "Other" ? form.custom_qualification.trim() : form.qualification;
    if (!finalQualification) {
      newErrors.qualification = "Please select or enter your qualification.";
    }

    if (!form.specialization.trim()) {
      newErrors.specialization = "Specialization is required.";
    }
    if (!form.college_name.trim()) {
      newErrors.college_name = "College name is required.";
    }
    if (!form.university_name.trim()) {
      newErrors.university_name = "University name is required.";
    }
    if (!form.passed_out_year) {
      newErrors.passed_out_year = "Passed out year is required.";
    }

    const pct = Number(form.percentage);
    if (form.percentage === "" || Number.isNaN(pct) || pct < 0 || pct > 100) {
      newErrors.percentage = "Enter a valid percentage between 0 and 100.";
    }

    if (!form.total_experience.trim()) {
      newErrors.total_experience = "Total experience is required (e.g. 0 Years or 2 Years).";
    }
    if (!form.interested_job_role.trim()) {
      newErrors.interested_job_role = "Interested job role is required.";
    }
    if (!form.preferred_job_location.trim()) {
      newErrors.preferred_job_location = "Preferred job location is required.";
    }
    if (!form.expected_salary.trim()) {
      newErrors.expected_salary = "Expected salary is required.";
    }
    if (!form.notice_period.trim()) {
      newErrors.notice_period = "Notice period is required.";
    }

    if (!resumeFile) {
      newErrors.resume = "Please upload your resume in PDF format (max 5 MB).";
    }

    let empHasErrors = false;
    if (form.experience_level === "Experienced") {
      const listToCheck = employments.length > 0 ? employments : [createEmptyEmployment()];
      if (employments.length === 0) {
        setEmployments(listToCheck);
      }
      const empValidation = validateEmploymentList(listToCheck);
      empHasErrors = empValidation.hasErrors;
      setEmploymentErrors(empValidation.itemErrors);
    } else {
      setEmploymentErrors([]);
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0 && !empHasErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError("");

    if (!validateForm()) {
      setSubmitError("Please fix the highlighted fields before submitting your application.");
      return;
    }

    const finalQualification =
      form.qualification === "Other" ? form.custom_qualification.trim() : form.qualification;

    const payload = new FormData();
    payload.append("full_name", form.full_name.trim());
    payload.append("mobile_number", normalizeTenDigits(form.mobile_number));
    payload.append("whatsapp_number", normalizeTenDigits(form.whatsapp_number));
    payload.append("email", form.email.trim().toLowerCase());
    payload.append("current_location", form.current_location.trim());
    payload.append("date_of_birth", form.date_of_birth);
    payload.append("qualification", finalQualification);
    payload.append("specialization", form.specialization.trim());
    payload.append("college_name", form.college_name.trim());
    payload.append("university_name", form.university_name.trim());
    payload.append("passed_out_year", String(form.passed_out_year));
    payload.append("percentage", String(form.percentage));
    payload.append("experience_level", form.experience_level);
    payload.append("total_experience", form.total_experience.trim());
    payload.append("interested_job_role", form.interested_job_role.trim());
    payload.append("preferred_job_location", form.preferred_job_location.trim());
    payload.append("expected_salary", form.expected_salary.trim());
    payload.append("notice_period", form.notice_period.trim());
    if (form.experience_level === "Experienced") {
      payload.append(
        "previous_employments",
        JSON.stringify(serializeEmploymentsForApi(employments))
      );
    }
    payload.append("resume", resumeFile);

    setSubmitting(true);
    try {
      const response = await registerCandidate(payload);
      setSubmissionResult(response);
      setForm(INITIAL_FORM);
      setEmployments([]);
      setEmploymentErrors([]);
      setSameAsMobile(false);
      setResumeFile(null);
      setErrors({});
    } catch (err) {
      const detail = err.response?.data?.detail;
      if (typeof detail === "string") {
        setSubmitError(detail);
      } else if (!err.response || err.response.status === 503) {
        setSubmitError(
          "Cannot reach the backend API server. Make sure FastAPI is running on port 8000."
        );
      } else {
        setSubmitError(
          "Unable to submit your application right now. Please verify your inputs and try again."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submissionResult) {
    const { candidate, sheets_synced, sheets_message, message } = submissionResult;
    return (
      <Paper
        elevation={0}
        sx={{
          p: { xs: 3, sm: 5 },
          borderRadius: 3,
          border: "1px solid #DBEAFE",
          textAlign: "center",
          boxShadow: "0 12px 32px rgba(30, 58, 138, 0.08)",
        }}
      >
        <CheckCircleOutlineIcon sx={{ fontSize: 68, color: "success.main", mb: 1.5 }} />
        <Typography variant="h4" gutterBottom color="primary.dark">
          Registration Successful!
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 580, mx: "auto", mb: 3 }}>
          {message} Our pharmaceutical recruitment team will review your profile and contact you regarding matching opportunities.
        </Typography>

        <Paper
          variant="outlined"
          sx={{
            p: 2.5,
            maxWidth: 600,
            mx: "auto",
            mb: 3,
            textAlign: "left",
            bgcolor: "#F8FAFC",
            borderColor: "#E2E8F0",
          }}
        >
          <Grid container spacing={1.5}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" color="text.secondary">Candidate Name</Typography>
              <Typography variant="body2" fontWeight={600}>{candidate.full_name}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" color="text.secondary">Mobile Number</Typography>
              <Typography variant="body2" fontWeight={600}>{candidate.mobile_number}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" color="text.secondary">Qualification</Typography>
              <Typography variant="body2" fontWeight={600}>
                {candidate.qualification} ({candidate.passed_out_year})
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" color="text.secondary">Preferred Role & Location</Typography>
              <Typography variant="body2" fontWeight={600}>
                {candidate.interested_job_role} • {candidate.preferred_job_location}
              </Typography>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Typography variant="caption" color="text.secondary">Reference ID</Typography>
              <Typography variant="body2" sx={{ fontFamily: "monospace" }}>{candidate.id}</Typography>
            </Grid>
          </Grid>
        </Paper>

        <Alert
          severity={sheets_synced ? "success" : "info"}
          sx={{ maxWidth: 600, mx: "auto", mb: 3, textAlign: "left" }}
        >
          <strong>Google Sheets Sync:</strong> {sheets_message}
        </Alert>

        <Button
          variant="contained"
          size="large"
          onClick={() => setSubmissionResult(null)}
          sx={{
            background: "linear-gradient(90deg, #1D4ED8 0%, #6D28D9 100%)",
          }}
        >
          Submit Another Application
        </Button>
      </Paper>
    );
  }

  return (
    <Paper
      component="form"
      onSubmit={handleSubmit}
      noValidate
      elevation={0}
      sx={{
        p: { xs: 2.5, sm: 4 },
        borderRadius: 3,
        border: "1px solid #E2E8F0",
        boxShadow: "0 12px 32px rgba(15, 23, 42, 0.06)",
      }}
    >
      {submitError && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setSubmitError("")}>
          {submitError}
        </Alert>
      )}

      {/* 1. Personal Information */}
      <SectionHeading
        icon={<PersonOutlineIcon />}
        title="Personal Information"
        subtitle="Provide your contact details so recruiters can reach you promptly"
      />

      <Grid container spacing={2.5} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            required
            label="Full Name"
            placeholder="e.g., Priya Sharma"
            value={form.full_name}
            onChange={handleFieldChange("full_name")}
            error={Boolean(errors.full_name)}
            helperText={errors.full_name}
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            required
            label="Email Address"
            type="email"
            placeholder="e.g., priya.sharma@gmail.com"
            value={form.email}
            onChange={handleFieldChange("email")}
            error={Boolean(errors.email)}
            helperText={errors.email}
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            required
            label="Mobile Number"
            placeholder="10-digit mobile number"
            value={form.mobile_number}
            onChange={handleFieldChange("mobile_number")}
            error={Boolean(errors.mobile_number)}
            helperText={errors.mobile_number}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            required
            label="WhatsApp Number"
            placeholder="10-digit WhatsApp number"
            value={form.whatsapp_number}
            onChange={handleFieldChange("whatsapp_number")}
            disabled={sameAsMobile}
            error={Boolean(errors.whatsapp_number)}
            helperText={errors.whatsapp_number}
          />
          <FormControlLabel
            control={<Checkbox size="small" checked={sameAsMobile} onChange={handleSameAsMobile} />}
            label={<Typography variant="caption">Same as Mobile Number</Typography>}
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            required
            label="Current Location"
            placeholder="City / State (e.g., Hyderabad, Telangana)"
            value={form.current_location}
            onChange={handleFieldChange("current_location")}
            error={Boolean(errors.current_location)}
            helperText={errors.current_location}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            required
            label="Date of Birth"
            type="date"
            InputLabelProps={{ shrink: true }}
            value={form.date_of_birth}
            onChange={handleFieldChange("date_of_birth")}
            error={Boolean(errors.date_of_birth)}
            helperText={errors.date_of_birth}
          />
        </Grid>
      </Grid>

      {/* 2. Educational Information */}
      <SectionHeading
        icon={<SchoolOutlinedIcon color="secondary" />}
        title="Educational Information"
        subtitle="Enter your highest academic qualification and graduation details"
      />

      <Grid container spacing={2.5} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <FormControl fullWidth required error={Boolean(errors.qualification)}>
            <InputLabel id="qualification-label">Qualification</InputLabel>
            <Select
              labelId="qualification-label"
              label="Qualification"
              value={form.qualification}
              onChange={handleFieldChange("qualification")}
            >
              {QUALIFICATION_OPTIONS.map((q) => (
                <MenuItem key={q} value={q}>
                  {q}
                </MenuItem>
              ))}
            </Select>
            {errors.qualification && <FormHelperText>{errors.qualification}</FormHelperText>}
          </FormControl>
        </Grid>

        {form.qualification === "Other" && (
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              required
              label="Specify Qualification"
              placeholder="e.g., Pharm.D"
              value={form.custom_qualification}
              onChange={handleFieldChange("custom_qualification")}
              error={Boolean(errors.qualification)}
            />
          </Grid>
        )}

        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            required
            label="Specialization"
            placeholder="e.g., Biotechnology, Chemistry, Pharmaceutics"
            value={form.specialization}
            onChange={handleFieldChange("specialization")}
            error={Boolean(errors.specialization)}
            helperText={errors.specialization}
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            required
            label="College Name"
            placeholder="Enter your college name"
            value={form.college_name}
            onChange={handleFieldChange("college_name")}
            error={Boolean(errors.college_name)}
            helperText={errors.college_name}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            required
            label="University Name"
            placeholder="Enter your university name"
            value={form.university_name}
            onChange={handleFieldChange("university_name")}
            error={Boolean(errors.university_name)}
            helperText={errors.university_name}
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <FormControl fullWidth required error={Boolean(errors.passed_out_year)}>
            <InputLabel id="passed-out-year-label">Passed Out Year</InputLabel>
            <Select
              labelId="passed-out-year-label"
              label="Passed Out Year"
              value={form.passed_out_year}
              onChange={handleFieldChange("passed_out_year")}
            >
              {PASSED_OUT_YEARS.map((year) => (
                <MenuItem key={year} value={year}>
                  {year}
                </MenuItem>
              ))}
            </Select>
            {errors.passed_out_year && <FormHelperText>{errors.passed_out_year}</FormHelperText>}
          </FormControl>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            required
            label="Percentage (%)"
            type="number"
            inputProps={{ min: 0, max: 100, step: "0.01" }}
            placeholder="e.g., 78.5"
            value={form.percentage}
            onChange={handleFieldChange("percentage")}
            error={Boolean(errors.percentage)}
            helperText={errors.percentage}
          />
        </Grid>
      </Grid>

      {/* 3. Job Information */}
      <SectionHeading
        icon={<WorkOutlineIcon />}
        title="Job Information"
        subtitle="Tell us about your experience level and pharmaceutical career preferences"
      />

      <Grid container spacing={2.5} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <FormControl component="fieldset">
            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 0.5 }}>
              Experience Status *
            </Typography>
            <RadioGroup
              row
              value={form.experience_level}
              onChange={handleFieldChange("experience_level")}
            >
              <FormControlLabel value="Fresher" control={<Radio color="primary" />} label="Fresher" />
              <FormControlLabel value="Experienced" control={<Radio color="secondary" />} label="Experienced" />
            </RadioGroup>
          </FormControl>
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            required
            label="Total Experience"
            placeholder="e.g., 0 Years, 1.5 Years, 3 Years"
            value={form.total_experience}
            onChange={handleFieldChange("total_experience")}
            error={Boolean(errors.total_experience)}
            helperText={errors.total_experience || "Enter '0 Years' if Fresher"}
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <Autocomplete
            freeSolo
            options={PHARMA_JOB_ROLES}
            value={form.interested_job_role}
            onInputChange={(_, newValue) => {
              setForm((prev) => ({ ...prev, interested_job_role: newValue }));
              if (errors.interested_job_role) {
                setErrors((prev) => ({ ...prev, interested_job_role: "" }));
              }
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                required
                label="Interested Job Role"
                placeholder="Select or type pharma job role"
                error={Boolean(errors.interested_job_role)}
                helperText={errors.interested_job_role}
              />
            )}
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <Autocomplete
            freeSolo
            options={PHARMA_LOCATIONS}
            value={form.preferred_job_location}
            onInputChange={(_, newValue) => {
              setForm((prev) => ({ ...prev, preferred_job_location: newValue }));
              if (errors.preferred_job_location) {
                setErrors((prev) => ({ ...prev, preferred_job_location: "" }));
              }
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                required
                label="Preferred Job Location"
                placeholder="Select or type preferred city"
                error={Boolean(errors.preferred_job_location)}
                helperText={errors.preferred_job_location}
              />
            )}
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            required
            label="Expected Salary"
            placeholder="e.g., 3.2 LPA or 25,000/month"
            value={form.expected_salary}
            onChange={handleFieldChange("expected_salary")}
            error={Boolean(errors.expected_salary)}
            helperText={errors.expected_salary}
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <FormControl fullWidth required error={Boolean(errors.notice_period)}>
            <InputLabel id="notice-period-label">Notice Period</InputLabel>
            <Select
              labelId="notice-period-label"
              label="Notice Period"
              value={form.notice_period}
              onChange={handleFieldChange("notice_period")}
            >
              {NOTICE_PERIOD_OPTIONS.map((opt) => (
                <MenuItem key={opt} value={opt}>
                  {opt}
                </MenuItem>
              ))}
            </Select>
            {errors.notice_period && <FormHelperText>{errors.notice_period}</FormHelperText>}
          </FormControl>
        </Grid>
      </Grid>

      {form.experience_level === "Experienced" && (
        <>
          <SectionHeading
            icon={<BusinessCenterIcon color="secondary" />}
            title="Previous Employment Details"
            subtitle="Add your previous company history, CTC, HR contact, and document availability"
          />
          <EmploymentSection
            employments={employments}
            onChange={setEmployments}
            errors={employmentErrors}
            onClearItemError={handleClearEmploymentError}
          />
        </>
      )}

      {/* 4. Resume Upload */}
      <SectionHeading
        icon={<DescriptionIcon color="secondary" />}
        title="Resume Upload"
        subtitle="Upload your updated resume in PDF format (Maximum size: 5 MB)"
      />

      <Box
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleFileDrop}
        onClick={() => fileInputRef.current?.click()}
        sx={{
          border: "2px dashed",
          borderColor: errors.resume ? "error.main" : resumeFile ? "primary.main" : "#CBD5E1",
          borderRadius: 3,
          p: 3.5,
          textAlign: "center",
          cursor: "pointer",
          bgcolor: resumeFile ? "#EFF6FF" : "#F8FAFC",
          transition: "all 0.2s ease",
          "&:hover": {
            borderColor: "primary.main",
            bgcolor: "#EFF6FF",
          },
          mb: 1,
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          hidden
          onChange={(e) => validateAndAttachFile(e.target.files?.[0])}
        />
        <CloudUploadIcon sx={{ fontSize: 44, color: resumeFile ? "primary.main" : "secondary.main", mb: 1 }} />
        {resumeFile ? (
          <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="center" flexWrap="wrap">
            <Chip
              color="primary"
              label={`${resumeFile.name} (${(resumeFile.size / (1024 * 1024)).toFixed(2)} MB)`}
            />
            <Button
              size="small"
              color="error"
              startIcon={<DeleteOutlineIcon />}
              onClick={(e) => {
                e.stopPropagation();
                setResumeFile(null);
                if (fileInputRef.current) fileInputRef.current.value = "";
              }}
            >
              Remove
            </Button>
          </Stack>
        ) : (
          <>
            <Typography variant="subtitle1" fontWeight={600}>
              Click to browse or drag and drop your PDF resume here
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Accepted format: PDF only • Maximum file size: 5 MB
            </Typography>
          </>
        )}
      </Box>
      {errors.resume && (
        <Typography variant="caption" color="error" sx={{ display: "block", mb: 2 }}>
          {errors.resume}
        </Typography>
      )}

      <Box sx={{ mt: 4, display: "flex", justifyContent: "flex-end" }}>
        <Button
          type="submit"
          variant="contained"
          size="large"
          disabled={submitting}
          endIcon={submitting ? <CircularProgress size={20} color="inherit" /> : <SendIcon />}
          sx={{
            px: 4,
            py: 1.4,
            fontSize: "1rem",
            background: "linear-gradient(90deg, #1D4ED8 0%, #6D28D9 100%)",
            boxShadow: "0 8px 20px rgba(29, 78, 216, 0.25)",
          }}
        >
          {submitting ? "Submitting Application..." : "Submit Registration"}
        </Button>
      </Box>
    </Paper>
  );
}
