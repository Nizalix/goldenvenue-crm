"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";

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
    assignedUser: User;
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

export default function IntegrationsPage() {
    const [integrations, setIntegrations] = useState<Integration[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState<string | null>(null);
    const { addToast } = useToast();

    const [formData, setFormData] = useState<Record<string, any>>({});

    useEffect(() => {
        fetchData();
    }, []);

    async function fetchData() {
        try {
            const [intRes, userRes] = await Promise.all([
                fetch("/api/integrations"),
                fetch("/api/users"), // Assuming you have this endpoint
            ]);

            const intData = await intRes.json();
            const userData = await userRes.json();

            setIntegrations(intData.integrations || []);
            setUsers(userData.users || []);

            // Initialize form data from existing integrations
            const initial: Record<string, any> = {};
            intData.integrations?.forEach((i: Integration) => {
                initial[i.type] = {
                    assignedUser: i.assignedUser._id,
                    isActive: i.isActive,
                    webhookSecret: i.webhookSecret || "",
                };
            });
            setFormData(initial);
        } catch (error) {
            // ✅ NEW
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
                    assignedUser: data.assignedUser,
                    isActive: data.isActive,
                    webhookSecret: data.webhookSecret || undefined,
                }),
            });

            if (res.ok) {
                // ✅ NEW
                addToast({ title: "Success", description: `${type} configured successfully`, variant: "success" });
                fetchData();
            } else {
                const err = await res.json();

                // ✅ NEW
                addToast({ title: "Error", description: err.error || "Failed to save", variant: "error" });
            }
        } catch (error) {
            // ✅ NEW
            addToast({ title: "Error", description: "Failed to save integration", variant: "error" });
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

    return (
        <div className="p-8 max-w-4xl mx-auto">
            <h1 className="text-3xl font-bold mb-2">Ad Integrations</h1>
            <p className="text-muted-foreground mb-8">
                Connect Google Ads, Facebook Ads, and Instagram Ads to automatically capture leads into your CRM.
            </p>

            <div className="space-y-6">
                {(Object.keys(INTEGRATION_INFO) as Array<keyof typeof INTEGRATION_INFO>).map((type) => {
                    const info = INTEGRATION_INFO[type];
                    const existing = integrations.find((i) => i.type === type);
                    const data = formData[type] || { assignedUser: "", isActive: true, webhookSecret: "" };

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

                                <div className="space-y-2">
                                    <Label>Assign Leads To</Label>
                                    <Select
                                        value={data.assignedUser || ""}
                                        onChange={(e: React.ChangeEvent<HTMLSelectElement>) => updateForm(type, "assignedUser", e.target.value)}
                                    >
                                        <option value="">Select a user</option>
                                        {users.map((u) => (
                                            <option key={u._id} value={u._id}>
                                                {u.name} ({u.email}) - {u.role}
                                            </option>
                                        ))}
                                    </Select>
                                </div>

                                <div className="flex items-center justify-between">
                                    <Label>Active</Label>
                                    <Switch
                                        checked={data.isActive ?? true}
                                        onCheckedChange={(v) => updateForm(type, "isActive", v)}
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
                                    disabled={saving === type || !data.assignedUser}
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