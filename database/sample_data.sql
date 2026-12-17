USE hospital_management_db;

INSERT INTO departments (department_name, description, floor_number, department_status)
VALUES
('Cardiology', 'Heart and cardiovascular treatment', 2, 'ACTIVE'),
('Neurology', 'Brain and nervous system care', 3, 'ACTIVE'),
('Orthopedics', 'Bone and joint treatment', 1, 'ACTIVE');

INSERT INTO doctors
(doctor_name, email, phone, specialization, qualification, consultation_fee, department_id, availability_status)
VALUES
('Dr. Arun Kumar', 'arun@hospital.com', '9876543210', 'Cardiologist', 'MBBS, MD', 700.00, 1, 'AVAILABLE'),
('Dr. Meera Rao', 'meera@hospital.com', '9876543212', 'Neurologist', 'MBBS, DM', 850.00, 2, 'AVAILABLE');

INSERT INTO patients
(patient_name, email, phone, date_of_birth, gender, blood_group, address, registered_at)
VALUES
('Rahul Sharma', 'rahul@gmail.com', '9876543211', '2002-05-15', 'MALE', 'O+', 'Mysuru, Karnataka', NOW());
