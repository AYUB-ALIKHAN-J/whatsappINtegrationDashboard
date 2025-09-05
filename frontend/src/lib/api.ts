export async function fetchDepartmentCounts() {
  const res = await fetch(`${baseURL}/customers/counts/by-department`);
  if (!res.ok) throw new Error('Failed to fetch department counts');
  const data = await res.json();
  return data.counts;
}
export async function fetchDepartments() {
  const res = await fetch(`${baseURL}/admin/departments`);
  if (!res.ok) throw new Error('Failed to fetch departments');
  const data = await res.json();
  return data.departments;
}
// API service for backend integration (MongoDB-based)
// Update the baseURL to your backend server

export const baseURL = 'http://localhost:3000'; // Change to your backend URL

export async function fetchCustomers(department: string) {
  const res = await fetch(`${baseURL}/customers?department=${department}`);
  if (!res.ok) throw new Error('Failed to fetch customers');
  return res.json();
}

export async function fetchMessages(customerId: string, department?: string) {
  const url = department 
    ? `${baseURL}/chat/messages/${customerId}?department=${department}`
    : `${baseURL}/chat/messages/${customerId}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch messages');
  return res.json();
}


// Send text message
export async function sendMessage(customerId: string, staffId: string, staffName: string, content: string) {
  const res = await fetch(`${baseURL}/chat/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customerId, staffId, staffName, content })
  });
  if (!res.ok) throw new Error('Failed to send message');
  return res.json();
}

// Send media message (image/document)
export async function sendMediaMessage(
  customerId: string,
  staffId: string,
  staffName: string,
  content: string,
  type: 'image' | 'document',
  file_data: string,
  file_type: string,
  fileName: string
) {
  const res = await fetch(`${baseURL}/chat/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerId,
      staffId,
      staffName,
      content,
      type,
      file_data,
      file_type,
      fileName
    })
  });
  if (!res.ok) throw new Error('Failed to send media message');
  return res.json();
}

export async function updateCustomerStatus(customerId: string, nextStatus: string) {
  const res = await fetch(`${baseURL}/customers/${customerId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: nextStatus })
  });
  if (!res.ok) throw new Error('Failed to update status');
  return res.json();
}

export async function fetchStaff(department: string) {
  const res = await fetch(`${baseURL}/staff?department=${department}`);
  if (!res.ok) throw new Error('Failed to fetch staff');
  return res.json();
}
