import AsyncStorage from "@react-native-async-storage/async-storage";

const CUSTOMERS_KEY = "@app_customers";
const CURRENT_COMPANY_KEY = "@app_current_company_id";

export type CustomerPhone = {
  id: string;
  label: string; // cell | work | home | other
  number: string;
  isDefault?: boolean;
};

export type CustomerEmail = {
  id: string;
  label: string; // personal | work | billing | other
  email: string;
  isDefault?: boolean;
};

export type CustomerAddress = {
  id: string;
  label: string;
  street1: string;
  street2?: string;
  city?: string;
  state?: string;
  zip?: string;
  notes?: string;
  isDefault?: boolean;
  type?: string; // billing | service
};

export type Customer = {
  id: string;
  company_id: string;
  name: string;

  // Legacy single-value fields kept for backward compatibility
  phone: string;
  email: string;
  address: string;

  // New multi-value fields
  phones: CustomerPhone[];
  emails: CustomerEmail[];
  addresses: CustomerAddress[];

  useBillingAsService?: boolean;

  notes: string;
  created_at: string;
  updated_at: string;
};

// Temporary fallback until real company bootstrap is in place
const DEFAULT_COMPANY_ID = "default-company";

const generateId = (): string => {
  return `${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .substring(2, 9)}`;
};

const normalizeText = (value: any): string => {
  return String(value || "").trim();
};

const buildAddressLine = (
  address: Partial<CustomerAddress> | null | undefined
): string => {
  if (!address) return "";

  const parts: string[] = [];

  if (address.street1) parts.push(String(address.street1).trim());
  if (address.street2) parts.push(String(address.street2).trim());

  const cityStateZip = [
    address.city ? String(address.city).trim() : "",
    address.state ? String(address.state).trim() : "",
    address.zip ? String(address.zip).trim() : "",
  ]
    .filter(Boolean)
    .join(", ")
    .replace(", ,", ",");

  if (cityStateZip) parts.push(cityStateZip);

  return parts.filter(Boolean).join(", ");
};

const normalizePhones = (rawPhones: any, legacyPhone: string): CustomerPhone[] => {
  const safeLegacyPhone = normalizeText(legacyPhone);

  if (Array.isArray(rawPhones) && rawPhones.length > 0) {
    const normalized = rawPhones
      .map((phone: any, index: number): CustomerPhone => {
        return {
          id: normalizeText(phone?.id) || generateId(),
          label: normalizeText(phone?.label) || (index === 0 ? "cell" : "other"),
          number: normalizeText(phone?.number),
          isDefault: Boolean(phone?.isDefault),
        };
      })
      .filter((phone) => Boolean(phone.number));

    if (normalized.length === 0 && safeLegacyPhone) {
      return [
        {
          id: generateId(),
          label: "cell",
          number: safeLegacyPhone,
          isDefault: true,
        },
      ];
    }

    const hasDefault = normalized.some((phone) => phone.isDefault);
    if (!hasDefault && normalized.length > 0) {
      normalized[0].isDefault = true;
    }

    return normalized;
  }

  if (safeLegacyPhone) {
    return [
      {
        id: generateId(),
        label: "cell",
        number: safeLegacyPhone,
        isDefault: true,
      },
    ];
  }

  return [];
};

const normalizeEmails = (rawEmails: any, legacyEmail: string): CustomerEmail[] => {
  const safeLegacyEmail = normalizeText(legacyEmail);

  if (Array.isArray(rawEmails) && rawEmails.length > 0) {
    const normalized = rawEmails
      .map((email: any, index: number): CustomerEmail => {
        return {
          id: normalizeText(email?.id) || generateId(),
          label:
            normalizeText(email?.label) || (index === 0 ? "personal" : "other"),
          email: normalizeText(email?.email),
          isDefault: Boolean(email?.isDefault),
        };
      })
      .filter((email) => Boolean(email.email));

    if (normalized.length === 0 && safeLegacyEmail) {
      return [
        {
          id: generateId(),
          label: "personal",
          email: safeLegacyEmail,
          isDefault: true,
        },
      ];
    }

    const hasDefault = normalized.some((email) => email.isDefault);
    if (!hasDefault && normalized.length > 0) {
      normalized[0].isDefault = true;
    }

    return normalized;
  }

  if (safeLegacyEmail) {
    return [
      {
        id: generateId(),
        label: "personal",
        email: safeLegacyEmail,
        isDefault: true,
      },
    ];
  }

  return [];
};

const normalizeAddresses = (
  rawAddresses: any,
  legacyAddress: string
): CustomerAddress[] => {
  const safeLegacyAddress = normalizeText(legacyAddress);

  if (Array.isArray(rawAddresses) && rawAddresses.length > 0) {
    const normalized = rawAddresses
      .map((addr: any, index: number): CustomerAddress => {
        const normalizedAddress: CustomerAddress = {
          id: normalizeText(addr?.id) || generateId(),
          label: normalizeText(addr?.label) || `Address ${index + 1}`,
          street1: normalizeText(addr?.street1),
          street2: normalizeText(addr?.street2),
          city: normalizeText(addr?.city),
          state: normalizeText(addr?.state),
          zip: normalizeText(addr?.zip),
          notes: normalizeText(addr?.notes),
          isDefault: Boolean(addr?.isDefault),
          type: normalizeText(addr?.type) || (index === 0 ? "billing" : "service"),
        };

        if (
          !normalizedAddress.street1 &&
          !normalizedAddress.city &&
          !normalizedAddress.state &&
          !normalizedAddress.zip &&
          safeLegacyAddress &&
          index === 0
        ) {
          normalizedAddress.street1 = safeLegacyAddress;
        }

        return normalizedAddress;
      })
      .filter((addr) => {
        return Boolean(
          addr.street1 ||
            addr.street2 ||
            addr.city ||
            addr.state ||
            addr.zip ||
            addr.notes
        );
      });

    if (normalized.length === 0 && safeLegacyAddress) {
      return [
        {
          id: generateId(),
          label: "Billing",
          street1: safeLegacyAddress,
          street2: "",
          city: "",
          state: "",
          zip: "",
          notes: "",
          isDefault: true,
          type: "billing",
        },
      ];
    }

    const hasDefault = normalized.some((addr) => addr.isDefault);
    if (!hasDefault && normalized.length > 0) {
      normalized[0].isDefault = true;
    }

    return normalized;
  }

  if (safeLegacyAddress) {
    return [
      {
        id: generateId(),
        label: "Billing",
        street1: safeLegacyAddress,
        street2: "",
        city: "",
        state: "",
        zip: "",
        notes: "",
        isDefault: true,
        type: "billing",
      },
    ];
  }

  return [];
};

const getDefaultPhone = (phones: CustomerPhone[]): CustomerPhone | null => {
  if (!Array.isArray(phones) || phones.length === 0) return null;
  return phones.find((phone) => phone.isDefault) || phones[0] || null;
};

const getDefaultEmail = (emails: CustomerEmail[]): CustomerEmail | null => {
  if (!Array.isArray(emails) || emails.length === 0) return null;
  return emails.find((email) => email.isDefault) || emails[0] || null;
};

const getDefaultAddress = (
  addresses: CustomerAddress[]
): CustomerAddress | null => {
  if (!Array.isArray(addresses) || addresses.length === 0) return null;
  return addresses.find((addr) => addr.isDefault) || addresses[0] || null;
};

const getBillingAddress = (
  addresses: CustomerAddress[]
): CustomerAddress | null => {
  if (!Array.isArray(addresses) || addresses.length === 0) return null;
  return (
    addresses.find((addr) => normalizeText(addr.type).toLowerCase() === "billing") ||
    getDefaultAddress(addresses)
  );
};

const normalizeCustomer = (customer: any): Customer => {
  const rawPhones = normalizePhones(customer?.phones, customer?.phone || "");
  const rawEmails = normalizeEmails(customer?.emails, customer?.email || "");
  const rawAddresses = normalizeAddresses(
    customer?.addresses,
    customer?.address || ""
  );

  const defaultPhone = getDefaultPhone(rawPhones);
  const defaultEmail = getDefaultEmail(rawEmails);
  const billingAddress = getBillingAddress(rawAddresses);

  return {
    id: normalizeText(customer?.id) || generateId(),
    company_id: normalizeText(customer?.company_id) || DEFAULT_COMPANY_ID,
    name: normalizeText(customer?.name),

    phone: normalizeText(customer?.phone) || defaultPhone?.number || "",
    email: normalizeText(customer?.email) || defaultEmail?.email || "",
    address:
      normalizeText(customer?.address) || buildAddressLine(billingAddress) || "",

    phones: rawPhones,
    emails: rawEmails,
    addresses: rawAddresses,

    useBillingAsService: Boolean(customer?.useBillingAsService),
    notes: normalizeText(customer?.notes),
    created_at: normalizeText(customer?.created_at) || new Date().toISOString(),
    updated_at: normalizeText(customer?.updated_at) || new Date().toISOString(),
  };
};

const loadAllCustomersRaw = async (): Promise<Customer[]> => {
  try {
    const data = await AsyncStorage.getItem(CUSTOMERS_KEY);
    if (!data) return [];

    const parsed = JSON.parse(data);
    if (!Array.isArray(parsed)) return [];

    return parsed.map(normalizeCustomer);
  } catch (error) {
    console.error("Error loading raw customers:", error);
    return [];
  }
};

const saveAllCustomersRaw = async (customers: Customer[]): Promise<void> => {
  await AsyncStorage.setItem(CUSTOMERS_KEY, JSON.stringify(customers));
};

const sortCustomersNewestFirst = (customers: Customer[]): Customer[] => {
  return [...customers].sort((a, b) => {
    const aTime = new Date(a.updated_at || a.created_at || 0).getTime();
    const bTime = new Date(b.updated_at || b.created_at || 0).getTime();
    return bTime - aTime;
  });
};

// Get current company ID
export const getCurrentCompanyId = async (): Promise<string> => {
  try {
    const companyId = await AsyncStorage.getItem(CURRENT_COMPANY_KEY);

    if (companyId && companyId.trim()) {
      return companyId;
    }

    await AsyncStorage.setItem(CURRENT_COMPANY_KEY, DEFAULT_COMPANY_ID);
    return DEFAULT_COMPANY_ID;
  } catch (error) {
    console.error("Error getting company ID:", error);
    return DEFAULT_COMPANY_ID;
  }
};

// Set current company ID
export const setCurrentCompanyId = async (companyId: string): Promise<void> => {
  try {
    await AsyncStorage.setItem(CURRENT_COMPANY_KEY, companyId);
  } catch (error) {
    console.error("Error setting company ID:", error);
  }
};

// Load all customers for current company
export const loadCustomers = async (): Promise<Customer[]> => {
  try {
    const companyId = await getCurrentCompanyId();
    const allCustomers = await loadAllCustomersRaw();

    const filtered = allCustomers.filter((c) => c.company_id === companyId);

    await saveAllCustomersRaw(allCustomers);

    return sortCustomersNewestFirst(filtered);
  } catch (error) {
    console.error("Error loading customers:", error);
    return [];
  }
};

// Save a new customer
export const saveCustomer = async (
  customerData: Omit<
    Customer,
    "id" | "company_id" | "created_at" | "updated_at"
  >
): Promise<Customer> => {
  try {
    const companyId = await getCurrentCompanyId();
    const allCustomers = await loadAllCustomersRaw();

    const now = new Date().toISOString();

    const normalizedInput = normalizeCustomer({
      ...customerData,
      id: generateId(),
      company_id: companyId,
      created_at: now,
      updated_at: now,
    });

    const defaultPhone = getDefaultPhone(normalizedInput.phones);
    const defaultEmail = getDefaultEmail(normalizedInput.emails);
    const billingAddress = getBillingAddress(normalizedInput.addresses);

    const newCustomer: Customer = {
      ...normalizedInput,
      company_id: companyId,
      phone: defaultPhone?.number || normalizedInput.phone || "",
      email: defaultEmail?.email || normalizedInput.email || "",
      address: buildAddressLine(billingAddress) || normalizedInput.address || "",
      created_at: now,
      updated_at: now,
    };

    allCustomers.push(newCustomer);
    await saveAllCustomersRaw(allCustomers);

    return newCustomer;
  } catch (error) {
    console.error("Error saving customer:", error);
    throw error;
  }
};

// Update an existing customer
export const updateCustomer = async (
  id: string,
  customerData: Partial<Omit<Customer, "id" | "company_id" | "created_at">>
): Promise<Customer | null> => {
  try {
    const companyId = await getCurrentCompanyId();
    const allCustomers = await loadAllCustomersRaw();

    const index = allCustomers.findIndex(
      (c) => c.id === id && c.company_id === companyId
    );

    if (index === -1) return null;

    const merged = normalizeCustomer({
      ...allCustomers[index],
      ...customerData,
      updated_at: new Date().toISOString(),
    });

    const defaultPhone = getDefaultPhone(merged.phones);
    const defaultEmail = getDefaultEmail(merged.emails);
    const billingAddress = getBillingAddress(merged.addresses);

    const updatedCustomer: Customer = {
      ...merged,
      phone:
        defaultPhone?.number || normalizeText(customerData.phone) || merged.phone || "",
      email:
        defaultEmail?.email || normalizeText(customerData.email) || merged.email || "",
      address:
        buildAddressLine(billingAddress) ||
        normalizeText(customerData.address) ||
        merged.address ||
        "",
      updated_at: new Date().toISOString(),
    };

    allCustomers[index] = updatedCustomer;
    await saveAllCustomersRaw(allCustomers);

    return updatedCustomer;
  } catch (error) {
    console.error("Error updating customer:", error);
    throw error;
  }
};

// Delete a customer
export const deleteCustomer = async (id: string): Promise<boolean> => {
  try {
    const companyId = await getCurrentCompanyId();
    const allCustomers = await loadAllCustomersRaw();

    const filteredCustomers = allCustomers.filter(
      (c) => !(c.id === id && c.company_id === companyId)
    );

    if (filteredCustomers.length === allCustomers.length) {
      return false;
    }

    await saveAllCustomersRaw(filteredCustomers);
    return true;
  } catch (error) {
    console.error("Error deleting customer:", error);
    return false;
  }
};

// Get a single customer by ID
export const getCustomerById = async (id: string): Promise<Customer | null> => {
  try {
    const companyId = await getCurrentCompanyId();
    const customers = await loadCustomers();
    return (
      customers.find((c) => c.id === id && c.company_id === companyId) || null
    );
  } catch (error) {
    console.error("Error getting customer by ID:", error);
    return null;
  }
};

// ---------- PHONE HELPERS ----------

export const addCustomerPhone = async (
  customerId: string,
  phoneData: Omit<CustomerPhone, "id">
): Promise<Customer | null> => {
  try {
    const customer = await getCustomerById(customerId);
    if (!customer) return null;

    const existingPhones = Array.isArray(customer.phones) ? [...customer.phones] : [];

    let nextPhones = existingPhones.map((phone) => ({
      ...phone,
      isDefault: phoneData.isDefault ? false : phone.isDefault,
    }));

    const newPhone: CustomerPhone = {
      id: generateId(),
      label: normalizeText(phoneData.label) || "other",
      number: normalizeText(phoneData.number),
      isDefault: Boolean(phoneData.isDefault) || nextPhones.length === 0,
    };

    if (!newPhone.number) return customer;

    nextPhones.push(newPhone);

    return await updateCustomer(customerId, {
      phones: nextPhones,
    });
  } catch (error) {
    console.error("Error adding customer phone:", error);
    throw error;
  }
};

export const updateCustomerPhone = async (
  customerId: string,
  phoneId: string,
  updates: Partial<Omit<CustomerPhone, "id">>
): Promise<Customer | null> => {
  try {
    const customer = await getCustomerById(customerId);
    if (!customer) return null;

    let nextPhones = customer.phones.map((phone) => {
      if (phone.id !== phoneId) return phone;

      return {
        ...phone,
        ...updates,
        label:
          updates.label !== undefined ? normalizeText(updates.label) : phone.label,
        number:
          updates.number !== undefined
            ? normalizeText(updates.number)
            : phone.number,
        isDefault:
          updates.isDefault !== undefined
            ? Boolean(updates.isDefault)
            : phone.isDefault,
      };
    });

    nextPhones = nextPhones.filter((phone) => Boolean(phone.number));

    if (updates.isDefault) {
      nextPhones = nextPhones.map((phone) => ({
        ...phone,
        isDefault: phone.id === phoneId,
      }));
    }

    if (nextPhones.length > 0 && !nextPhones.some((phone) => phone.isDefault)) {
      nextPhones[0].isDefault = true;
    }

    return await updateCustomer(customerId, {
      phones: nextPhones,
    });
  } catch (error) {
    console.error("Error updating customer phone:", error);
    throw error;
  }
};

export const deleteCustomerPhone = async (
  customerId: string,
  phoneId: string
): Promise<Customer | null> => {
  try {
    const customer = await getCustomerById(customerId);
    if (!customer) return null;

    let nextPhones = customer.phones.filter((phone) => phone.id !== phoneId);

    if (nextPhones.length > 0 && !nextPhones.some((phone) => phone.isDefault)) {
      nextPhones[0].isDefault = true;
    }

    return await updateCustomer(customerId, {
      phones: nextPhones,
    });
  } catch (error) {
    console.error("Error deleting customer phone:", error);
    throw error;
  }
};

export const setDefaultCustomerPhone = async (
  customerId: string,
  phoneId: string
): Promise<Customer | null> => {
  try {
    const customer = await getCustomerById(customerId);
    if (!customer) return null;

    const nextPhones = customer.phones.map((phone) => ({
      ...phone,
      isDefault: phone.id === phoneId,
    }));

    return await updateCustomer(customerId, {
      phones: nextPhones,
    });
  } catch (error) {
    console.error("Error setting default phone:", error);
    throw error;
  }
};

// ---------- EMAIL HELPERS ----------

export const addCustomerEmail = async (
  customerId: string,
  emailData: Omit<CustomerEmail, "id">
): Promise<Customer | null> => {
  try {
    const customer = await getCustomerById(customerId);
    if (!customer) return null;

    const existingEmails = Array.isArray(customer.emails) ? [...customer.emails] : [];

    let nextEmails = existingEmails.map((email) => ({
      ...email,
      isDefault: emailData.isDefault ? false : email.isDefault,
    }));

    const newEmail: CustomerEmail = {
      id: generateId(),
      label: normalizeText(emailData.label) || "other",
      email: normalizeText(emailData.email),
      isDefault: Boolean(emailData.isDefault) || nextEmails.length === 0,
    };

    if (!newEmail.email) return customer;

    nextEmails.push(newEmail);

    return await updateCustomer(customerId, {
      emails: nextEmails,
    });
  } catch (error) {
    console.error("Error adding customer email:", error);
    throw error;
  }
};

export const updateCustomerEmail = async (
  customerId: string,
  emailId: string,
  updates: Partial<Omit<CustomerEmail, "id">>
): Promise<Customer | null> => {
  try {
    const customer = await getCustomerById(customerId);
    if (!customer) return null;

    let nextEmails = customer.emails.map((email) => {
      if (email.id !== emailId) return email;

      return {
        ...email,
        ...updates,
        label:
          updates.label !== undefined ? normalizeText(updates.label) : email.label,
        email:
          updates.email !== undefined
            ? normalizeText(updates.email)
            : email.email,
        isDefault:
          updates.isDefault !== undefined
            ? Boolean(updates.isDefault)
            : email.isDefault,
      };
    });

    nextEmails = nextEmails.filter((email) => Boolean(email.email));

    if (updates.isDefault) {
      nextEmails = nextEmails.map((email) => ({
        ...email,
        isDefault: email.id === emailId,
      }));
    }

    if (nextEmails.length > 0 && !nextEmails.some((email) => email.isDefault)) {
      nextEmails[0].isDefault = true;
    }

    return await updateCustomer(customerId, {
      emails: nextEmails,
    });
  } catch (error) {
    console.error("Error updating customer email:", error);
    throw error;
  }
};

export const deleteCustomerEmail = async (
  customerId: string,
  emailId: string
): Promise<Customer | null> => {
  try {
    const customer = await getCustomerById(customerId);
    if (!customer) return null;

    let nextEmails = customer.emails.filter((email) => email.id !== emailId);

    if (nextEmails.length > 0 && !nextEmails.some((email) => email.isDefault)) {
      nextEmails[0].isDefault = true;
    }

    return await updateCustomer(customerId, {
      emails: nextEmails,
    });
  } catch (error) {
    console.error("Error deleting customer email:", error);
    throw error;
  }
};

export const setDefaultCustomerEmail = async (
  customerId: string,
  emailId: string
): Promise<Customer | null> => {
  try {
    const customer = await getCustomerById(customerId);
    if (!customer) return null;

    const nextEmails = customer.emails.map((email) => ({
      ...email,
      isDefault: email.id === emailId,
    }));

    return await updateCustomer(customerId, {
      emails: nextEmails,
    });
  } catch (error) {
    console.error("Error setting default email:", error);
    throw error;
  }
};

// ---------- ADDRESS HELPERS ----------

export const addCustomerAddress = async (
  customerId: string,
  addressData: Omit<CustomerAddress, "id">
): Promise<Customer | null> => {
  try {
    const customer = await getCustomerById(customerId);
    if (!customer) return null;

    const existingAddresses = Array.isArray(customer.addresses)
      ? [...customer.addresses]
      : [];

    let nextAddresses = existingAddresses.map((addr) => ({
      ...addr,
      isDefault: addressData.isDefault ? false : addr.isDefault,
    }));

    const newAddress: CustomerAddress = {
      id: generateId(),
      label:
        normalizeText(addressData.label) ||
        (normalizeText(addressData.type).toLowerCase() === "billing"
          ? "Billing"
          : `Service Address ${nextAddresses.length + 1}`),
      street1: normalizeText(addressData.street1),
      street2: normalizeText(addressData.street2),
      city: normalizeText(addressData.city),
      state: normalizeText(addressData.state),
      zip: normalizeText(addressData.zip),
      notes: normalizeText(addressData.notes),
      type: normalizeText(addressData.type) || "service",
      isDefault: Boolean(addressData.isDefault) || nextAddresses.length === 0,
    };

    nextAddresses.push(newAddress);

    return await updateCustomer(customerId, {
      addresses: nextAddresses,
    });
  } catch (error) {
    console.error("Error adding customer address:", error);
    throw error;
  }
};

export const updateCustomerAddress = async (
  customerId: string,
  addressId: string,
  updates: Partial<Omit<CustomerAddress, "id">>
): Promise<Customer | null> => {
  try {
    const customer = await getCustomerById(customerId);
    if (!customer) return null;

    let nextAddresses = customer.addresses.map((addr) => {
      if (addr.id !== addressId) return addr;

      return {
        ...addr,
        ...updates,
        label:
          updates.label !== undefined
            ? normalizeText(updates.label)
            : addr.label,
        street1:
          updates.street1 !== undefined
            ? normalizeText(updates.street1)
            : addr.street1,
        street2:
          updates.street2 !== undefined
            ? normalizeText(updates.street2)
            : addr.street2,
        city:
          updates.city !== undefined ? normalizeText(updates.city) : addr.city,
        state:
          updates.state !== undefined
            ? normalizeText(updates.state)
            : addr.state,
        zip: updates.zip !== undefined ? normalizeText(updates.zip) : addr.zip,
        notes:
          updates.notes !== undefined
            ? normalizeText(updates.notes)
            : addr.notes,
        type:
          updates.type !== undefined ? normalizeText(updates.type) : addr.type,
        isDefault:
          updates.isDefault !== undefined
            ? Boolean(updates.isDefault)
            : addr.isDefault,
      };
    });

    if (updates.isDefault) {
      nextAddresses = nextAddresses.map((addr) => ({
        ...addr,
        isDefault: addr.id === addressId,
      }));
    }

    return await updateCustomer(customerId, {
      addresses: nextAddresses,
    });
  } catch (error) {
    console.error("Error updating customer address:", error);
    throw error;
  }
};

export const deleteCustomerAddress = async (
  customerId: string,
  addressId: string
): Promise<Customer | null> => {
  try {
    const customer = await getCustomerById(customerId);
    if (!customer) return null;

    let nextAddresses = customer.addresses.filter(
      (addr) => addr.id !== addressId
    );

    if (
      nextAddresses.length > 0 &&
      !nextAddresses.some((addr) => addr.isDefault)
    ) {
      nextAddresses[0].isDefault = true;
    }

    return await updateCustomer(customerId, {
      addresses: nextAddresses,
    });
  } catch (error) {
    console.error("Error deleting customer address:", error);
    throw error;
  }
};

export const setDefaultCustomerAddress = async (
  customerId: string,
  addressId: string
): Promise<Customer | null> => {
  try {
    const customer = await getCustomerById(customerId);
    if (!customer) return null;

    const nextAddresses = customer.addresses.map((addr) => ({
      ...addr,
      isDefault: addr.id === addressId,
    }));

    return await updateCustomer(customerId, {
      addresses: nextAddresses,
    });
  } catch (error) {
    console.error("Error setting default address:", error);
    throw error;
  }
};

// ---------- GETTERS ----------

export const getCustomerDefaultPhone = (
  customer: Customer | null | undefined
): CustomerPhone | null => {
  if (!customer || !Array.isArray(customer.phones)) return null;
  return getDefaultPhone(customer.phones);
};

export const getCustomerDefaultEmail = (
  customer: Customer | null | undefined
): CustomerEmail | null => {
  if (!customer || !Array.isArray(customer.emails)) return null;
  return getDefaultEmail(customer.emails);
};

export const getCustomerDefaultAddress = (
  customer: Customer | null | undefined
): CustomerAddress | null => {
  if (!customer || !Array.isArray(customer.addresses)) return null;
  return getDefaultAddress(customer.addresses);
};

export const getCustomerBillingAddress = (
  customer: Customer | null | undefined
): CustomerAddress | null => {
  if (!customer || !Array.isArray(customer.addresses)) return null;
  return getBillingAddress(customer.addresses);
};

export const getCustomerServiceAddresses = (
  customer: Customer | null | undefined
): CustomerAddress[] => {
  if (!customer || !Array.isArray(customer.addresses)) return [];
  return customer.addresses.filter(
    (addr) => normalizeText(addr.type).toLowerCase() === "service"
  );
};

export const getCustomerDefaultPhoneLine = (
  customer: Customer | null | undefined
): string => {
  if (!customer) return "";
  const defaultPhone = getCustomerDefaultPhone(customer);
  return defaultPhone?.number || customer.phone || "";
};

export const getCustomerDefaultEmailLine = (
  customer: Customer | null | undefined
): string => {
  if (!customer) return "";
  const defaultEmail = getCustomerDefaultEmail(customer);
  return defaultEmail?.email || customer.email || "";
};

export const getCustomerDefaultAddressLine = (
  customer: Customer | null | undefined
): string => {
  if (!customer) return "";
  const billingAddress = getCustomerBillingAddress(customer);
  return buildAddressLine(billingAddress) || customer.address || "";
};