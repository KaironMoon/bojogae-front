import { crmGet } from "@/services/crm-service";
import { findRegisteredCrmCustomerWithFetcher } from "./crm-customer-lookup-utils.js";

export async function checkRegisteredCrmCustomer({ name, phone, rrn }) {
  return findRegisteredCrmCustomerWithFetcher({ name, phone, rrn }, (params) =>
    crmGet("/customers", params),
  );
}
