def valid_candidate_payload(**overrides):
    data = {
        "full_name": "Aarav Sharma",
        "mobile_number": "9876543210",
        "whatsapp_number": "9876543210",
        "email": "aarav.sharma@example.com",
        "current_location": "Hyderabad",
        "date_of_birth": "2001-05-14",
        "qualification": "B.Pharm",
        "specialization": "Pharmaceutical Sciences",
        "college_name": "NIPER Hyderabad",
        "university_name": "NIPER",
        "passed_out_year": "2024",
        "percentage": "82.5",
        "experience_level": "Fresher",
        "total_experience": "0 Years",
        "interested_job_role": "Quality Control (QC)",
        "preferred_job_location": "Hyderabad",
        "expected_salary": "3.5 LPA",
        "notice_period": "Immediate",
    }
    data.update(overrides)
    return data


def sample_employment_payload(**overrides):
    data = {
        "company_name": "Cipla Ltd",
        "company_location": "Hyderabad",
        "designation": "QC Analyst",
        "date_of_joining": "2022-01-10",
        "relieving_date": "2024-06-30",
        "total_years_experience": "2.5 Years",
        "last_drawn_ctc": "4.2 LPA",
        "expected_ctc": "5.5 LPA",
        "notice_period": "30 Days",
        "reason_for_leaving": "Career progression",
        "hr_name": "Ananya Rao",
        "hr_contact_number": "9876501234",
        "relieving_letter_available": True,
        "experience_letter_available": True,
        "last_3_months_payslips_available": True,
    }
    data.update(overrides)
    return data
