// src/lib/updateCustomerName.ts
import { authenticatedFetch } from "./auth-api";

/**
 * Updates a customer's name by ID.
 * @param customerId The customer's ID
 * @param newName The new name to set
 */
export async function updateCustomerName(customerId: string, newName: string):Promise<void> {
  const response = await authenticatedFetch(`/customers/${customerId}/name`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: newName })
  });
  if (!response.ok) {
    throw new Error("Failed to update customer name");
  }
   return new Promise((resolve) => setTimeout(resolve, 300));
}


