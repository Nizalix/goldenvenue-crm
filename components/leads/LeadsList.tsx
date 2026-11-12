"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Tooltip } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { LeadStatus, UserRole } from "@/lib/constants";
import { Card, CardContent } from "@/components/ui/card";
import { AdvancedFilters, FilterState } from "./AdvancedFilters";
import dayjs from "dayjs";

interface FollowUp {
  _id: string;
  date: string;
  time: string;
  comment: string;
  createdBy: { name: string; email: string };
  createdAt: string;
}

interface Lead {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  address: string;
  status: LeadStatus;
  source: string;
  assignedUser: { name: string; email: string };
  eventDate?: string;
  numberOfPeople?: number;
  location?: string;
  occasion?: string;
  budget?: number;
  createdAt: string;
  updatedAt: string;
  followUps?: FollowUp[];
}

interface LeadsListProps {
  userRole: string;
  userId: string;
}

export function LeadsList({ userRole, userId }: LeadsListProps) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [assignedUserFilter, setAssignedUserFilter] = useState("");
  const [users, setUsers] = useState<Array<{ id: string; name: string; email: string }>>([]);
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const [totalPages, setTotalPages] = useState(1);
  const [totalLeads, setTotalLeads] = useState(0);
  const [refreshCountdown, setRefreshCountdown] = useState(60);
  const [refreshInterval, setRefreshInterval] = useState(60);
  const [filters, setFilters] = useState<FilterState>({
    search: "",
    name: "",
    email: "",
    phone: "",
    address: "",
    statuses: [],
    sources: [],
    assignedUsers: [],
    createdFrom: "",
    createdTo: "",
    updatedFrom: "",
    updatedTo: "",
    sortBy: "createdAt",
    sortOrder: "desc",
  });

  useEffect(() => {
    fetchUsers();
  }, [userRole]);

  useEffect(() => {
    fetchLeads();
  }, [search, statusFilter, assignedUserFilter, page, filters, itemsPerPage]);

  useEffect(() => {
    const interval = setInterval(() => {
      setRefreshCountdown((prev) => {
        if (prev <= 1) {
          fetchLeads();
          return refreshInterval;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [refreshInterval]);

  useEffect(() => {
    setRefreshCountdown(refreshInterval);
  }, [refreshInterval]);

  const fetchUsers = async () => {
    if ([UserRole.ADMIN].includes(userRole as UserRole)) {
      const res = await fetch("/api/users");
      const data = await res.json();
      setUsers(data.users || []);
    }
  };

  const fetchLeads = async () => {
    setLoading(true);
    const params = new URLSearchParams({
      page: page.toString(),
      limit: itemsPerPage.toString(),
    });

    const hasAdvancedFilters =
      filters.name ||
      filters.email ||
      filters.phone ||
      filters.address ||
      filters.statuses.length > 0 ||
      filters.sources.length > 0 ||
      filters.assignedUsers.length > 0 ||
      filters.createdFrom ||
      filters.createdTo ||
      filters.updatedFrom ||
      filters.updatedTo ||
      filters.sortBy !== "createdAt" ||
      filters.sortOrder !== "desc";

    if (hasAdvancedFilters) {
      if (filters.name) params.append("name", filters.name);
      if (filters.email) params.append("email", filters.email);
      if (filters.phone) params.append("phone", filters.phone);
      if (filters.address) params.append("address", filters.address);
      if (filters.statuses.length > 0) params.append("statuses", filters.statuses.join(","));
      if (filters.sources.length > 0) params.append("sources", filters.sources.join(","));
      if (filters.assignedUsers.length > 0) params.append("assignedUsers", filters.assignedUsers.join(","));
      if (filters.createdFrom) params.append("createdFrom", filters.createdFrom);
      if (filters.createdTo) params.append("createdTo", filters.createdTo);
      if (filters.updatedFrom) params.append("updatedFrom", filters.updatedFrom);
      if (filters.updatedTo) params.append("updatedTo", filters.updatedTo);
      params.append("sortBy", filters.sortBy);
      params.append("sortOrder", filters.sortOrder);
    } else {
      if (search) params.append("search", search);
      if (statusFilter) params.append("status", statusFilter);
      if (assignedUserFilter) {
        params.append("assignedUser", assignedUserFilter);
      }
    }

    const res = await fetch(`/api/leads?${params}`);
    const data = await res.json();
    setLeads(data.leads || []);
    setTotalPages(data.pagination?.pages || 1);
    setTotalLeads(data.pagination?.total || 0);
    setLoading(false);
  };

  const handleFiltersChange = (newFilters: FilterState) => {
    setFilters(newFilters);
    setPage(1);
  };

  const handleItemsPerPageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setItemsPerPage(parseInt(e.target.value));
    setPage(1);
  };

  const handleResetFilters = () => {
    setFilters({
      search: "",
      name: "",
      email: "",
      phone: "",
      address: "",
      statuses: [],
      sources: [],
      assignedUsers: [],
      createdFrom: "",
      createdTo: "",
      updatedFrom: "",
      updatedTo: "",
      sortBy: "createdAt",
      sortOrder: "desc",
    });
    setSearch("");
    setStatusFilter("");
    setAssignedUserFilter("");
    setPage(1);
  };

  const updateLeadStatus = async (leadId: string, newStatus: LeadStatus) => {
    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: newStatus }),
      });
      
      if (res.ok) {
        const data = await res.json();
        setLeads(leads.map(lead => 
          lead._id === leadId ? { ...lead, status: newStatus, followUps: data.lead?.followUps || [] } : lead
        ));
      }
    } catch (error) {
      console.error("Failed to update lead status:", error);
    }
  };

  const handleConvertToCustomer = async (leadId: string) => {
    try {
      const res = await fetch(`/api/leads/${leadId}/convert-to-customer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });
      
      if (res.ok) {
        fetchLeads();
      }
    } catch (error) {
      console.error("Failed to convert lead to customer:", error);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-4 md:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-gray-500" />
              <Input
                placeholder="Quick search (name, email, phone, address)..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-10"
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              {Object.values(LeadStatus).map((status) => (
                <option key={status} value={status}>
                  {status.charAt(0).toUpperCase() + status.slice(1).replace("-", " ")}
                </option>
              ))}
            </Select>
            {[UserRole.ADMIN].includes(userRole as UserRole) && (
              <Select
                value={assignedUserFilter}
                onChange={(e) => {
                  setAssignedUserFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All {userRole === UserRole.ADMIN ? "Users" : "Team Members"}</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </Select>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500 dark:text-gray-400">Show:</span>
          <select
            value={itemsPerPage}
            onChange={handleItemsPerPageChange}
            className="text-sm border border-gray-300 dark:border-gray-700 rounded-md px-2 py-1 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={25}>25</option>
            <option value={30}>30</option>
            <option value={50}>50</option>
          </select>
          <span className="text-sm text-gray-500 dark:text-gray-400">per page</span>
          {totalLeads > 0 && (
            <span className="text-sm text-gray-500 dark:text-gray-400 ml-4">Total: {totalLeads} leads</span>
          )}
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-500 dark:text-gray-400">
            Refreshing in <span className="font-semibold text-blue-600 dark:text-blue-400">{refreshCountdown}s</span>
          </span>
          <select
            value={refreshInterval}
            onChange={(e) => setRefreshInterval(parseInt(e.target.value))}
            className="text-sm border border-gray-300 dark:border-gray-700 rounded-md px-2 py-1 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300"
          >
            <option value={60}>1 min</option>
            <option value={120}>2 min</option>
            <option value={300}>5 min</option>
            <option value={600}>10 min</option>
          </select>
        </div>
      </div>

      <AdvancedFilters
        userRole={userRole}
        users={users}
        filters={filters}
        onFiltersChange={handleFiltersChange}
        onReset={handleResetFilters}
      />

      {loading ? (
        <div className="text-center py-8 text-gray-500 dark:text-gray-400">Loading...</div>
      ) : leads.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-gray-500 dark:text-gray-400">No leads found</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <table className="w-full border-collapse min-w-160">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-800">
                  <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-gray-900 dark:text-gray-100">
                    Serial No
                  </th>
                  <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-gray-900 dark:text-gray-100">
                    Name
                  </th>
                  <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-gray-900 dark:text-gray-100 hidden md:table-cell">
                    Phone
                  </th>
                  <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-gray-900 dark:text-gray-100 hidden sm:table-cell">
                    Event Date
                  </th>
                  <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-gray-900 dark:text-gray-100 hidden sm:table-cell">
                    No. of People
                  </th>
                  <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-gray-900 dark:text-gray-100 hidden sm:table-cell">
                    Location
                  </th>
                  <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-gray-900 dark:text-gray-100 hidden sm:table-cell">
                    Occasion
                  </th>
                  <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-gray-900 dark:text-gray-100 hidden sm:table-cell">
                    Budget
                  </th>
                  <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-gray-900 dark:text-gray-100">
                    Status
                  </th>
                  <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-gray-900 dark:text-gray-100">
                    Actions
                  </th>
                  <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-gray-900 dark:text-gray-100 hidden sm:table-cell">
                    Follow-up
                  </th>
                  <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-gray-900 dark:text-gray-100 hidden sm:table-cell">
                    Source
                  </th>
                  {userRole === UserRole.ADMIN && (
                    <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-gray-900 dark:text-gray-100 hidden lg:table-cell">
                      Assigned To
                    </th>
                  )}
                  <th className="px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-semibold text-gray-900 dark:text-gray-100 hidden md:table-cell">
                    Updated
                  </th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead, index) => (
                  <tr
                    key={lead._id}
                    className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                  >
                    <td className="px-3 sm:px-4 py-3">
                      {(page - 1) * itemsPerPage + index + 1}
                    </td>
                    <td className="px-3 sm:px-4 py-3">
                      <Link
                        href={`/leads/${lead._id}`}
                        className="font-medium text-blue-600 dark:text-blue-400 hover:underline text-sm"
                      >
                        {lead.name}
                      </Link>
                      <div className="sm:hidden mt-1 text-xs text-gray-500 dark:text-gray-400">
                        {lead.email}
                      </div>
                    </td>
                    <td className="px-3 sm:px-4 py-3 text-sm text-gray-600 dark:text-gray-300 hidden md:table-cell">
                      {lead?.phone || "N/A"}
                    </td>
                    <td className="px-3 sm:px-4 py-3 text-sm text-gray-600 dark:text-gray-300 hidden sm:table-cell">
                      {lead.eventDate ? dayjs(lead.eventDate).format("MMM D, YYYY") : "N/A"}
                    </td>
                    <td className="px-3 sm:px-4 py-3 text-sm text-gray-600 dark:text-gray-300 hidden sm:table-cell">
                      {lead.numberOfPeople || "N/A"}
                    </td>
                    <td className="px-3 sm:px-4 py-3 text-sm text-gray-600 dark:text-gray-300 hidden sm:table-cell max-w-40 truncate">
                      {lead.address ? (
                        <Tooltip text={lead.address}>
                          <span className="cursor-help">{lead.address.length > 20 ? lead.address.substring(0, 20) + "..." : lead.address}</span>
                        </Tooltip>
                      ) : "N/A"}
                    </td>
                    <td className="px-3 sm:px-4 py-3 text-sm text-gray-600 dark:text-gray-300 hidden sm:table-cell">
                      {lead.occasion || "N/A"}
                    </td>
                    <td className="px-3 sm:px-4 py-3 text-sm text-gray-600 dark:text-gray-300 hidden sm:table-cell">
                      {lead.budget ? `${lead.budget.toLocaleString()}` : "N/A"}
                    </td>
                    <td className="px-3 sm:px-4 py-3">
                      <Select
                        value={lead.status}
                        onChange={(e) => updateLeadStatus(lead._id, e.target.value as LeadStatus)}
                        className="w-auto min-w-35"
                      >
                        {Object.values(LeadStatus).map((status) => (
                          <option key={status} value={status}>
                            {status.charAt(0).toUpperCase() + status.slice(1).replace("-", " ")}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-3 sm:px-4 py-3">
                      {lead.status !== LeadStatus.CONVERTED && (
                        <Button
                          onClick={() => handleConvertToCustomer(lead._id)}
                          variant="default"
                          size="sm"
                          className="text-xs h-9 px-3 py-1 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white font-medium shadow-sm hover:shadow transition-all duration-200 rounded-lg"
                        >
                          <svg className="w-3.5 h-3.5 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          Convert
                        </Button>
                      )}
                    </td>
                    <td className="px-3 sm:px-4 py-3 text-sm text-gray-600 dark:text-gray-300 hidden sm:table-cell whitespace-nowrap">
                      {lead.followUps && lead.followUps.length > 0 ? (
                        <span className="inline-flex items-center gap-1">
                          <svg className="w-3.5 h-3.5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          {dayjs(lead.followUps[0].date).format("MMM D")} {lead.followUps[0].time}
                        </span>
                      ) : (
                        <span className="text-gray-400">---</span>
                      )}
                    </td>
                    <td className="px-3 sm:px-4 py-3 text-sm text-gray-600 dark:text-gray-300 hidden sm:table-cell">
                      {lead?.source?.toUpperCase() || "N/A"}
                    </td>
                    {userRole === UserRole.ADMIN && (
                      <td className="px-3 sm:px-4 py-3 text-sm text-gray-600 dark:text-gray-300 hidden lg:table-cell">
                        {lead.assignedUser?.name || "Unassigned"}
                      </td>
                    )}
                    <td className="px-3 sm:px-4 py-3 text-sm text-gray-500 dark:text-gray-400 hidden md:table-cell">
                      {dayjs(lead.updatedAt).format("MMM D, YYYY")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-1 text-sm disabled:opacity-50 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300"
              >
                Previous
              </button>
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-1 text-sm disabled:opacity-50 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}