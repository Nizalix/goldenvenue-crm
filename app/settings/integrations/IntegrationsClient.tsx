"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { CheckCircle, XCircle, AlertCircle, X } from "lucide-react";

interface User {
  _id: string;
  name: string;
  email: string;
  role: string;
}

interface Integration {
  _id: string;
  type: "google-ads" | "facebook-ads" | "instagram-ads";
  isActive: boolean;
  assignedUser?: User | null;
  distributeToAll: boolean;
  webhookSecret?: string;
  createdAt: string;
}

const INTEGRATION_INFO = {
  "google-ads": {
    name: "Google Ads",
    description: "Capture leads from Google Ads Lead Form Extensions.",
    icon: "🔍",
    webhookUrl: (origin: string) => `${origin}/api/webhooks/google-ads`,
  },
  "facebook-ads": {
    name: "Facebook Ads",
    description: "Capture leads from Facebook Lead Ads.",
    icon: "📘",
    webhookUrl: (origin: string) => `${origin}/api/webhooks/facebook-ads`,
  },
  "instagram-ads": {
    name: "Instagram Ads",
    description: "Capture leads from Instagram Lead Ads.",
    icon: "📸",
    webhookUrl: (origin: string) => `${origin}/api/webhooks/instagram-ads`,
  },
};

export function IntegrationsClient() {
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const { addToast } = useToast();

  const [formData, setFormData] = useState<Record<string, any>>({});
  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info'; title: string; message: string } | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    try {
      const [intRes, userRes] = await Promise.all([
        fetch("/api/integrations"),
        fetch("/api/users"),
      ]);

      const intData = await intRes.json();
      const userData = await userRes.json();

      setIntegrations(intData.integrations || []);
      setUsers(userData.users || []);

      const initial: Record<string, any> = {};
      intData.integrations?.forEach((i: Integration) => {
        initial[i.type] = {
          assignedUser: i.assignedUser?._id || "",
          distributeToAll: i.distributeToAll,
          isActive: i.isActive,
          webhookSecret: i.webhookSecret || "",
        };
      });
      setFormData(initial);
    } catch (error) {
      setBanner({
        type: 'error',
        title: 'Error',
        message: 'Failed to load integrations data'
      });
      addToast({ title: "Error", description: "Failed to load data", variant: "error" });
    } finally {
      setLoading(false);
    }
  }

  async function saveIntegration(type: string) {
    setSaving(type);
    try {
      const data = formData[type];
      const res = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          assignedUser: data.assignedUser || null,
          distributeToAll: !data.assignedUser,
          isActive: data.isActive,
          webhookSecret: data.webhookSecret || undefined,
        }),
      });

      if (res.ok) {
        const successMessage = `${INTEGRATION_INFO[type as keyof typeof INTEGRATION_INFO].name} configured successfully`;
        setBanner({
          type: 'success',
          title: 'Success',
          message: successMessage
        });
        addToast({
          title: "Success",
          description: successMessage,
          variant: "success",
        });
        fetchData();
        setTimeout(() => setBanner(null), 5000);
      } else {
        const err = await res.json();
        const errorMessage = err.error || "Failed to save integration";
        setBanner({
          type: 'error',
          title: 'Error',
          message: errorMessage
        });
        addToast({ title: "Error", description: errorMessage, variant: "error" });
        setTimeout(() => setBanner(null), 5000);
      }
    } catch (error) {
      const errorMessage = "Failed to save integration";
      setBanner({
        type: 'error',
        title: 'Error',
        message: errorMessage
      });
      addToast({ title: "Error", description: errorMessage, variant: "error" });
      setTimeout(() => setBanner(null), 5000);
    } finally {
      setSaving(null);
    }
  }

  function updateForm(type: string, field: string, value: any) {
    setFormData((prev) => ({
      ...prev,
      [type]: { ...prev[type], [field]: value },
    }));
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  if (loading) return <div className="p-8">Loading...</div>;

  const getBannerStyles = () => {
    if (!banner) return '';
    switch (banner.type) {
      case 'success':
        return 'border-green-200 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-200';
      case 'error':
        return 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200';
      case 'info':
      default:
        return 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200';
    }
  };

  const getBannerIcon = () => {
    if (!banner) return null;
    switch (banner.type) {
      case 'success':
        return <CheckCircle className="h-5 w-5" />;
      case 'error':
        return <XCircle className="h-5 w-5" />;
      case 'info':
      default:
        return <AlertCircle className="h-5 w-5" />;
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-2">Ad Integrations</h1>
      <p className="text-muted-foreground mb-8">
        Connect Google Ads, Facebook Ads, and Instagram Ads to automatically capture leads into your CRM.
      </p>

      {/* Critical Warning Banner - Always visible */}
      <Alert className="mb-6 border-red-300 bg-red-100 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
        <AlertCircle className="h-6 w-6" />
        <AlertTitle className="text-lg font-bold">⚠️ IMPORTANT - DO NOT MODIFY THIS PAGE ⚠️</AlertTitle>
        <AlertDescription className="text-base mt-2">
          <strong>These settings are pre-configured and critical for lead capture.</strong> Any changes to these integrations could stop leads from being automatically imported into your CRM. 
          If you need to modify these settings, please contact the system administrator first. Unauthorized changes may disrupt your lead flow and cause data loss.
        </AlertDescription>
      </Alert>
      
      

      <div className="space-y-6">
        {(Object.keys(INTEGRATION_INFO) as Array<keyof typeof INTEGRATION_INFO>).map((type) => {
          const info = INTEGRATION_INFO[type];
          const existing = integrations.find((i) => i.type === type);
          const data = formData[type] || { assignedUser: "", distributeToAll: true, isActive: true, webhookSecret: "" };

          return (
            <Card key={type}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <span className="text-2xl">{info.icon}</span>
                  {info.name}
                  {existing?.isActive && (
                    <span className="ml-auto text-xs bg-green-100 text-green-800 px-2 py-1 rounded-full">
                      Active
                    </span>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">{info.description}</p>

                {/* Distribution Mode Toggle */}
                <div className="flex items-center justify-between bg-muted p-3 rounded-md">
                  <div>
                    <div className="font-medium">Distribute to All Employees</div>
                    <div className="text-xs text-muted-foreground">
                      {data.distributeToAll || !data.assignedUser
                        ? "Leads will be round-robin distributed to all active employees"
                        : `Leads will go to: ${users.find((u) => u._id === data.assignedUser)?.name || "Selected user"}`}
                    </div>
                  </div>
                  <Switch
                    checked={!data.assignedUser}
                    onCheckedChange={(checked: boolean) => {
                      updateForm(type, "assignedUser", checked ? "" : (users[0]?._id || ""));
                    }}
                  />
                </div>

                {/* User Select (only when not distributing to all) */}
                {data.assignedUser && (
                  <div className="space-y-2">
                    <Label>Assign Leads To</Label>
                    <Select
                      value={data.assignedUser}
                      onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                        updateForm(type, "assignedUser", e.target.value)
                      }
                    >
                      <option value="">Select a user</option>
                      {users.map((u) => (
                        <option key={u._id} value={u._id}>
                          {u.name} ({u.email}) - {u.role}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <Label>Active</Label>
                  <Switch
                    checked={data.isActive ?? true}
                    onCheckedChange={(v: boolean) => updateForm(type, "isActive", v)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Webhook Secret (optional)</Label>
                  <Input
                    type="password"
                    placeholder="Enter webhook secret for verification"
                    value={data.webhookSecret || ""}
                    onChange={(e) => updateForm(type, "webhookSecret", e.target.value)}
                  />
                </div>

                <div className="bg-muted p-3 rounded-md">
                  <Label className="text-xs font-mono">Webhook URL</Label>
                  <p className="text-xs font-mono break-all">{info.webhookUrl(origin)}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Copy this URL into your {info.name} webhook settings.
                  </p>
                </div>

                <Button
                  onClick={() => saveIntegration(type)}
                  disabled={saving === type}
                  className="w-full"
                >
                  {saving === type ? "Saving..." : existing ? "Update" : "Save"} Configuration
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
      </div>
   
  );
}