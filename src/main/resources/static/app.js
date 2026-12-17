const api = "/api";

async function parseResponse(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { error: text };
  }
}

async function getData(path) {
  const response = await fetch(`${api}/${path}`);
  const data = await parseResponse(response);
  if (!response.ok) throw new Error(data?.error || `Request failed (${response.status})`);
  return data;
}

async function loadAll() {
  try {
    const [departments, doctors, patients, appointments] = await Promise.all([
      getData("departments"), getData("doctors"), getData("patients"), getData("appointments")
    ]);
    document.getElementById("departmentCount").textContent = departments.length;
    document.getElementById("doctorCount").textContent = doctors.length;
    document.getElementById("patientCount").textContent = patients.length;
    document.getElementById("appointmentCount").textContent = appointments.length;
    document.getElementById("output").textContent = "Dashboard refreshed successfully.";
  } catch (e) {
    document.getElementById("output").textContent = e.message;
  }
}

async function showList(moduleName) {
  try {
    const data = await getData(moduleName);
    document.getElementById("output").textContent = JSON.stringify(data, null, 2);
  } catch (e) {
    document.getElementById("output").textContent = e.message;
  }
}

document.getElementById("patientForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const messageEl = document.getElementById("message");
  const form = new FormData(event.target);
  const patient = {};
  for (const [key, value] of form.entries()) {
    const trimmed = typeof value === "string" ? value.trim() : value;
    patient[key] = trimmed === "" ? null : trimmed;
  }
  if (!patient.patientName) {
    messageEl.textContent = "Patient name is required.";
    return;
  }
  try {
    const response = await fetch(`${api}/patients`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patient)
    });
    const result = await parseResponse(response);
    if (!response.ok) throw new Error(result?.error || `Registration failed (${response.status})`);
    messageEl.textContent = `Patient registered. ID: ${result.patientId}`;
    event.target.reset();
    loadAll();
  } catch (e) {
    messageEl.textContent = e.message;
  }
});

loadAll();
