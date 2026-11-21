import React, { useState, useMemo, useEffect } from 'react';
import { Head, Link, setLayoutProps, usePage, useForm, router } from '@inertiajs/react';
import { retryGeneration } from '@/actions/App/Http/Controllers/GenerateAiPromtPage';
import {
    getGenerationStageText,
    isProjectGenerating,
    isProjectGenerationFailed,
} from '@/lib/project-status';
import {
    ChevronLeft,
    AlertCircle,
    Loader2,
    MonitorSmartphone,
    Laptop,
    Tablet,
    Smartphone,
    RotateCw,
    ExternalLink,
    Copy,
    Check,
    Edit3,
    Lock,
    Rocket,
    Palette,
    Layers,
    Type,
    Image as ImageIcon,
    Code2,
    Download,
    CheckCircle2,
    Globe,
    Calendar,
    FileCode,
    Maximize2,
    Compass,
    User,
    Briefcase,
    Mail,
    CreditCard,
    MessageSquareQuote,
    Newspaper,
    Grid,
    Wrench,
    ShieldCheck,
    Plus,
    Trash2,
    Clock,
    DollarSign,
    X,
    Settings
} from 'lucide-react';
import RequestModal from '../Booking/Client/RequestModal';

interface ProjectAsset {
    id: number;
    name: string;
    type?: string;
    path?: string;
    url?: string;
    created_at?: string;
}

interface Deployment {
    id: number;
    url: string;
    status: string;
    content_hash?: string;
    vercel_deployment_id?: string;
    created_at: string;
}

interface Workspace {
    id: number;
    name: string;
    slug?: string;
}

interface ProjectData {
    id: number;
    workspace_id: number;
    user_id: number;
    project_name: string;
    preferences?: string[];
    html_content?: string;
    status: string;
    project_url?: string | null;
    vercel_project_name?: string | null;
    deployment_status?: string | null;
    deployed_at?: string | null;
    created_at: string;
    updated_at: string;
    workspace?: Workspace;
    project_assets?: ProjectAsset[];
    projectAssets?: ProjectAsset[];
    deployments?: Deployment[];
    contact_emailer?: {
        id: number;
        recipient_email: string;
        reply_name: string;
        public_token: string;
        is_active: boolean;
        messages_count?: number;
    } | null;
    contactEmailer?: {
        id: number;
        recipient_email: string;
        reply_name: string;
        public_token: string;
        is_active: boolean;
        messages_count?: number;
    } | null;
    booking_enabled?: boolean;
    booking_public_token?: string | null;
    booking_notification_email?: string | null;
    booking_settings?: any;
    booking_services?: any[];
    bookingServices?: any[];
    bookings?: any[];
    client_requests?: any[];
    clientRequests?: any[];
}

function getPublicLiveUrl(p: { project_url?: string | null; vercel_project_name?: string | null }): string | null {
    if (p.vercel_project_name) {
        return `https://${p.vercel_project_name}.vercel.app`;
    }
    if (p.project_url) {
        const match = p.project_url.match(/https?:\/\/([a-z0-9-]+?)-[a-z0-9]{8,}-[a-z0-9-]+\.vercel\.app/i);
        if (match && match[1]) {
            return `https://${match[1]}.vercel.app`;
        }
        return p.project_url;
    }
    return null;
}

export default function ProjectShow({ project }: { project: ProjectData }) {
    const [activeTab, setActiveTab] = useState<'preview' | 'specs' | 'assets' | 'deployments' | 'code' | 'contact' | 'booking'>('preview');
    const [deviceMode, setDeviceMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
    const [iframeKey, setIframeKey] = useState<number>(0);
    const [copiedUrl, setCopiedUrl] = useState<boolean>(false);
    const [copiedCode, setCopiedCode] = useState<boolean>(false);
    const [copiedHex, setCopiedHex] = useState<string | null>(null);

    const isDeployed = project.deployment_status === 'deployed' || project.status === 'deployed';
    const isDeploying = project.deployment_status === 'deploying';
    const isGenerating = !isDeployed && !isDeploying && isProjectGenerating(project.status);
    const isFailed = !isDeployed && !isDeploying && isProjectGenerationFailed(project.status);
    const isLocked = isDeployed || isDeploying;
    const [isRetryingGeneration, setIsRetryingGeneration] = useState<boolean>(false);

    useEffect(() => {
        if (!isGenerating) return;

        const interval = setInterval(() => {
            router.reload({ only: ['project'] });
        }, 4000);

        return () => clearInterval(interval);
    }, [isGenerating]);

    const handleRetryGeneration = () => {
        router.post(
            retryGeneration(project.id).url,
            {},
            {
                preserveScroll: true,
                onStart: () => setIsRetryingGeneration(true),
                onFinish: () => setIsRetryingGeneration(false),
            },
        );
    };

    const liveUrl = getPublicLiveUrl(project);
    const assetsList = project.project_assets || project.projectAssets || [];
    const deploymentsList = project.deployments || [];
    const emailer = project.contact_emailer || project.contactEmailer;
    const servicesList = project.booking_services || project.bookingServices || [];
    const bookingsList = project.bookings || [];

    const [isRequestModalOpen, setIsRequestModalOpen] = useState<boolean>(false);
    const [copiedBookingUrl, setCopiedBookingUrl] = useState<boolean>(false);
    const [bookingSubTab, setBookingSubTab] = useState<'services' | 'settings' | 'appointments'>('services');
    const [serviceModalOpen, setServiceModalOpen] = useState<boolean>(false);
    const [editingService, setEditingService] = useState<any | null>(null);

    const { auth } = usePage().props as any;
    const currentUserEmail = auth?.user?.email || '';

    const pendingBookingRequest = useMemo(() => {
        const reqs = project.client_requests || project.clientRequests || [];
        return reqs.find((r: any) => r.category === 'booking_system' && r.status === 'pending');
    }, [project.client_requests, project.clientRequests]);

    const pendingIntake = useMemo(() => {
        if (!pendingBookingRequest?.description) return null;
        try {
            return JSON.parse(pendingBookingRequest.description);
        } catch {
            return null;
        }
    }, [pendingBookingRequest]);

    const bookingPublicUrl = project.booking_public_token
        ? (typeof window !== 'undefined' ? `${window.location.origin}/book/${project.booking_public_token}` : `/book/${project.booking_public_token}`)
        : '';

    // Services form
    const serviceForm = useForm({
        name: '',
        description: '',
        duration_minutes: 30,
        price: 50.0,
        currency: 'USD',
        is_active: true,
    });

    // Schedule Settings form
    const bookingSettingsForm = useForm({
        booking_notification_email: project.booking_notification_email || currentUserEmail || '',
        booking_settings: {
            start_time: project.booking_settings?.start_time || '09:00',
            end_time: project.booking_settings?.end_time || '17:00',
            days: project.booking_settings?.days || [1, 2, 3, 4, 5],
        },
    });

    const openAddServiceModal = () => {
        setEditingService(null);
        serviceForm.setData({
            name: '',
            description: '',
            duration_minutes: 30,
            price: 50.0,
            currency: 'USD',
            is_active: true,
        });
        serviceForm.clearErrors();
        setServiceModalOpen(true);
    };

    const openEditServiceModal = (service: any) => {
        setEditingService(service);
        serviceForm.setData({
            name: service.name,
            description: service.description || '',
            duration_minutes: Number(service.duration_minutes),
            price: Number(service.price),
            currency: service.currency || 'USD',
            is_active: Boolean(service.is_active),
        });
        serviceForm.clearErrors();
        setServiceModalOpen(true);
    };

    const handleServiceSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingService) {
            serviceForm.put(`/projects/${project.id}/booking/services/${editingService.id}`, {
                preserveScroll: true,
                onSuccess: () => setServiceModalOpen(false),
            });
        } else {
            serviceForm.post(`/projects/${project.id}/booking/services`, {
                preserveScroll: true,
                onSuccess: () => setServiceModalOpen(false),
            });
        }
    };

    const handleDeleteService = (serviceId: number) => {
        if (confirm('Are you sure you want to delete this service?')) {
            router.delete(`/projects/${project.id}/booking/services/${serviceId}`, {
                preserveScroll: true,
            });
        }
    };

    const handleBookingSettingsSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        bookingSettingsForm.put(`/projects/${project.id}/booking/settings`, {
            preserveScroll: true,
        });
    };

    const toggleBookingSettingsDay = (dayId: number) => {
        const currentDays = bookingSettingsForm.data.booking_settings?.days || [];
        const updated = currentDays.includes(dayId)
            ? currentDays.filter((d: number) => d !== dayId)
            : [...currentDays, dayId].sort();
        bookingSettingsForm.setData('booking_settings', {
            ...bookingSettingsForm.data.booking_settings,
            days: updated,
        });
    };

    const handleUpdateBookingStatus = (bookingId: number, status: 'completed' | 'cancelled') => {
        let reason: string | null = null;
        if (status === 'cancelled') {
            const promptVal = prompt('Cancel appointment? Enter optional cancellation reason (or click Cancel to abort):');
            if (promptVal === null) return;
            reason = promptVal.trim() || null;
        } else if (status === 'completed') {
            if (!confirm('Mark appointment as completed?')) return;
        }

        router.patch(`/projects/${project.id}/booking/${bookingId}/status`, {
            status,
            cancellation_reason: reason,
        }, {
            preserveScroll: true,
        });
    };

    // Set layout breadcrumbs
    setLayoutProps({
        breadcrumbs: [
            { title: 'Dashboard', href: '/dashboard' },
            { title: project.project_name || 'Project Details', href: '#' },
        ],
    });

    // Parse project preferences into structured map
    const parsedSpecs = useMemo(() => {
        const specs: Record<string, string> = {
            description: '',
            content: '',
            layout: '',
            colorPalette: '',
            typography: '',
        };

        if (Array.isArray(project.preferences)) {
            project.preferences.forEach((pref) => {
                const colonIdx = pref.indexOf(':');
                if (colonIdx !== -1) {
                    const key = pref.substring(0, colonIdx).trim().toLowerCase();
                    const val = pref.substring(colonIdx + 1).trim();
                    if (key.includes('description') || key.includes('industry')) {
                        specs.description = val;
                    } else if (key.includes('content') || key.includes('section')) {
                        specs.content = val;
                    } else if (key.includes('layout')) {
                        specs.layout = val;
                    } else if (key.includes('color') || key.includes('palette')) {
                        specs.colorPalette = val;
                    } else if (key.includes('typography') || key.includes('font')) {
                        specs.typography = val;
                    }
                }
            });
        }
        return specs;
    }, [project.preferences]);

    // Content sections list
    const contentSections = useMemo(() => {
        if (!parsedSpecs.content) return [];
        return parsedSpecs.content.split(',').map((s) => s.trim()).filter(Boolean);
    }, [parsedSpecs.content]);

    // Color Swatches generation based on theme
    const colorSwatches = useMemo(() => {
        const paletteStr = parsedSpecs.colorPalette.toLowerCase();
        if (paletteStr.includes('ocean') || paletteStr.includes('navy') || paletteStr.includes('aqua')) {
            return [
                { name: 'Navy Primary', hex: '#0A192F', role: 'Header & Accents' },
                { name: 'Deep Slate', hex: '#1E293B', role: 'Surface Background' },
                { name: 'Vibrant Aqua', hex: '#00B4D8', role: 'Primary CTA' },
                { name: 'Sky Cyan', hex: '#90E0EF', role: 'Highlight' },
                { name: 'Clean White', hex: '#FFFFFF', role: 'Card Base' },
            ];
        }
        if (paletteStr.includes('luxury') || paletteStr.includes('gold') || paletteStr.includes('black')) {
            return [
                { name: 'Obsidian Jet', hex: '#09090B', role: 'Dark Base' },
                { name: 'Rich Charcoal', hex: '#1C1917', role: 'Card Background' },
                { name: 'Warm Gold', hex: '#D4AF37', role: 'Primary Accent' },
                { name: 'Champagne', hex: '#F3E5AB', role: 'Soft Highlight' },
                { name: 'Pure White', hex: '#FFFFFF', role: 'Contrast' },
            ];
        }
        if (paletteStr.includes('emerald') || paletteStr.includes('green') || paletteStr.includes('forest')) {
            return [
                { name: 'Forest Dark', hex: '#064E3B', role: 'Brand Dark' },
                { name: 'Vivid Emerald', hex: '#10B981', role: 'Primary CTA' },
                { name: 'Sage Mint', hex: '#A7F3D0', role: 'Subtle Tint' },
                { name: 'Slate Gray', hex: '#334155', role: 'Body Typography' },
                { name: 'Crisp White', hex: '#FFFFFF', role: 'Background' },
            ];
        }
        if (paletteStr.includes('sunset') || paletteStr.includes('rose') || paletteStr.includes('warm')) {
            return [
                { name: 'Wine Velvet', hex: '#4A0E17', role: 'Deep Contrast' },
                { name: 'Vibrant Rose', hex: '#E11D48', role: 'Hero Accent' },
                { name: 'Amber Glow', hex: '#F97316', role: 'Button / Action' },
                { name: 'Soft Cream', hex: '#FFFBEB', role: 'Card Surface' },
                { name: 'Charcoal', hex: '#18181B', role: 'Headings' },
            ];
        }
        return [
            { name: 'Midnight', hex: '#0F172A', role: 'Primary Brand' },
            { name: 'Electric Indigo', hex: '#6366F1', role: 'Interactive Accent' },
            { name: 'Cool Slate', hex: '#64748B', role: 'Secondary Text' },
            { name: 'Neutral Gray', hex: '#F1F5F9', role: 'Surface Fill' },
            { name: 'Pure White', hex: '#FFFFFF', role: 'Base Canvas' },
        ];
    }, [parsedSpecs.colorPalette]);

    // Download HTML handler
    const handleDownloadHtml = () => {
        if (!project.html_content) return;
        const blob = new Blob([project.html_content], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        const safeName = (project.project_name || 'website').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        link.download = `${safeName}.html`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    // Copy live URL handler
    const handleCopyUrl = (url: string) => {
        navigator.clipboard.writeText(url);
        setCopiedUrl(true);
        setTimeout(() => setCopiedUrl(false), 2000);
    };

    // Copy HTML Code handler
    const handleCopyCode = () => {
        if (!project.html_content) return;
        navigator.clipboard.writeText(project.html_content);
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
    };

    // Copy Hex code handler
    const handleCopyHex = (hex: string) => {
        navigator.clipboard.writeText(hex);
        setCopiedHex(hex);
        setTimeout(() => setCopiedHex(null), 1500);
    };

    // Open standalone preview window
    const handleOpenInNewTab = () => {
        if (project.html_content) {
            const blob = new Blob([project.html_content], { type: 'text/html' });
            const url = URL.createObjectURL(blob);
            window.open(url, '_blank');
        }
    };

    // Calculate approximate size & line count
    const codeStats = useMemo(() => {
        if (!project.html_content) return { lines: 0, kb: '0' };
        const lines = project.html_content.split('\n').length;
        const bytes = new Blob([project.html_content]).size;
        const kb = (bytes / 1024).toFixed(1);
        return { lines, kb };
    }, [project.html_content]);

    // Helper icon for sections
    const getSectionIcon = (sectionName: string) => {
        const lower = sectionName.toLowerCase();
        if (lower.includes('hero')) return <Compass className="w-4 h-4 text-blue-500" />;
        if (lower.includes('about')) return <User className="w-4 h-4 text-emerald-500" />;
        if (lower.includes('service')) return <Briefcase className="w-4 h-4 text-amber-500" />;
        if (lower.includes('contact')) return <Mail className="w-4 h-4 text-violet-500" />;
        if (lower.includes('pricing')) return <CreditCard className="w-4 h-4 text-green-500" />;
        if (lower.includes('testimonial')) return <MessageSquareQuote className="w-4 h-4 text-pink-500" />;
        if (lower.includes('blog') || lower.includes('news')) return <Newspaper className="w-4 h-4 text-indigo-500" />;
        if (lower.includes('gallery') || lower.includes('portfolio')) return <Grid className="w-4 h-4 text-cyan-500" />;
        return <Layers className="w-4 h-4 text-zinc-400" />;
    };

    return (
        <>
            <Head title={`${project.project_name || 'Project Details'} | StudioSync`} />

            <div className="flex flex-col flex-1 h-full min-h-screen bg-background text-foreground">
                <div className="w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 mx-auto flex flex-col gap-6">

                    {/* TOP ACTION BAR & BREADCRUMB */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border/60">
                        {/* Left: Back button + Title + Badges */}
                        <div className="flex items-start sm:items-center gap-4">
                            <Link
                                href="/dashboard"
                                className="shrink-0 flex items-center justify-center w-10 h-10 transition-colors bg-card border rounded-full shadow-sm text-muted-foreground hover:text-foreground hover:bg-muted border-border"
                                title="Return to Projects"
                            >
                                <ChevronLeft className="w-5 h-5" />
                            </Link>

                            <div>
                                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                                        {project.project_name || 'Untitled Project'}
                                    </h1>

                                    {/* Deployment Status Pill */}
                                    {isDeployed ? (
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shadow-sm">
                                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                            Live on Vercel
                                        </span>
                                    ) : isDeploying ? (
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30">
                                            <RotateCw className="w-3.5 h-3.5 animate-spin" />
                                            Deploying...
                                        </span>
                                    ) : isGenerating ? (
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/30">
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            Generating...
                                        </span>
                                    ) : isFailed ? (
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30">
                                            <AlertCircle className="w-3.5 h-3.5" />
                                            Generation Failed
                                        </span>
                                    ) : (
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                            project.status === 'completed'
                                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                                        }`}>
                                            {project.status === 'completed' ? 'Draft Ready' : 'Draft'}
                                        </span>
                                    )}

                                    {/* Locked Badge */}
                                    {isLocked && (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-border">
                                            <Lock className="w-3 h-3 text-muted-foreground" />
                                            Editing Locked
                                        </span>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                                    {project.workspace && (
                                        <>
                                            <span className="inline-flex items-center">
                                                <Globe className="w-3.5 h-3.5 mr-1 opacity-70" />
                                                Workspace: <strong className="ml-1 font-medium text-foreground">{project.workspace.name}</strong>
                                            </span>
                                            <span>•</span>
                                        </>
                                    )}
                                    <span className="inline-flex items-center">
                                        <Calendar className="w-3.5 h-3.5 mr-1 opacity-70" />
                                        Created {new Date(project.created_at).toLocaleDateString()}
                                    </span>
                                    {project.deployed_at && (
                                        <>
                                            <span>•</span>
                                            <span className="inline-flex items-center text-emerald-600 dark:text-emerald-400">
                                                <Rocket className="w-3.5 h-3.5 mr-1" />
                                                Deployed {new Date(project.deployed_at).toLocaleDateString()}
                                            </span>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Right: Quick Action Buttons */}
                        <div className="flex flex-wrap items-center gap-2">
                            {/* Create Service Request Button */}
                            <Link
                                href={`/requests/create?project_id=${project.id}`}
                                className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-lg shadow-sm transition-all bg-indigo-600 hover:bg-indigo-700 text-white"
                                title="Request email setup, custom domain, backend feature, or service"
                            >
                                <Wrench className="w-4 h-4 mr-1.5" />
                                Request Service
                            </Link>

                            {/* Live Site Visit Button */}
                            {liveUrl && (
                                <a
                                    href={liveUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-lg shadow-sm transition-all bg-emerald-600 hover:bg-emerald-700 text-white"
                                >
                                    <ExternalLink className="w-4 h-4 mr-1.5" />
                                    Visit Live Site
                                </a>
                            )}

                            {/* Copy Live URL Button */}
                            {liveUrl && (
                                <button
                                    onClick={() => handleCopyUrl(liveUrl)}
                                    className="inline-flex items-center justify-center px-3 py-2 text-sm font-medium rounded-lg border border-border bg-card hover:bg-muted text-foreground transition-colors shadow-sm"
                                    title="Copy Live Domain URL"
                                >
                                    {copiedUrl ? (
                                        <Check className="w-4 h-4 text-emerald-500 mr-1.5" />
                                    ) : (
                                        <Copy className="w-4 h-4 text-muted-foreground mr-1.5" />
                                    )}
                                    {copiedUrl ? 'Copied!' : 'Copy Link'}
                                </button>
                            )}

                            {/* Edit Page Button (Only if NOT locked) */}
                            {project.html_content && !isLocked && (
                                <Link
                                    href={`/projects/${project.id}/edit`}
                                    className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-lg shadow-sm transition-all bg-primary text-primary-foreground hover:bg-primary/90"
                                >
                                    <Edit3 className="w-4 h-4 mr-1.5" />
                                    Edit Page
                                </Link>
                            )}

                            {/* Download HTML Button */}
                            {project.html_content && (
                                <button
                                    onClick={handleDownloadHtml}
                                    className="inline-flex items-center justify-center px-3 py-2 text-sm font-medium rounded-lg border border-border bg-card hover:bg-muted text-foreground transition-colors shadow-sm"
                                    title="Export static HTML bundle"
                                >
                                    <Download className="w-4 h-4 text-muted-foreground mr-1.5" />
                                    Export HTML
                                </button>
                            )}
                        </div>
                    </div>

                    {/* VERCEL PRODUCTION DEPLOYMENT BANNER (IF DEPLOYED) */}
                    {isDeployed && liveUrl && (
                        <div className="relative overflow-hidden rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 sm:p-5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-start sm:items-center gap-3.5">
                                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
                                        <Rocket className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h3 className="text-sm font-semibold text-foreground">
                                                Production Deployment is Live
                                            </h3>
                                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                        </div>
                                        <a
                                            href={liveUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-xs sm:text-sm font-mono text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 mt-0.5 break-all"
                                        >
                                            {liveUrl}
                                            <ExternalLink className="w-3.5 h-3.5 inline shrink-0" />
                                        </a>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            This project is published on Vercel's global CDN. Code editing is locked to preserve production integrity.
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                                    <button
                                        onClick={() => handleCopyUrl(liveUrl)}
                                        className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-md bg-card border border-border hover:bg-muted text-foreground transition-colors shadow-sm"
                                    >
                                        {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-500 mr-1" /> : <Copy className="w-3.5 h-3.5 mr-1 text-muted-foreground" />}
                                        {copiedUrl ? 'Copied' : 'Copy URL'}
                                    </button>
                                    <a
                                        href={liveUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center px-3.5 py-1.5 text-xs font-semibold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors"
                                    >
                                        Visit Site
                                    </a>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* DEPLOYING IN-PROGRESS BANNER */}
                    {isDeploying && (
                        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-4 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-lg bg-indigo-500/10 flex items-center justify-center shrink-0">
                                    <RotateCw className="w-5 h-5 text-indigo-600 animate-spin" />
                                </div>
                                <div>
                                    <h4 className="text-sm font-semibold text-foreground">Deployment in Progress</h4>
                                    <p className="text-xs text-muted-foreground">
                                        Your website is being uploaded and distributed across Vercel CDN nodes.
                                    </p>
                                </div>
                            </div>
                            <span className="text-xs font-mono text-indigo-500 bg-indigo-500/10 px-2.5 py-1 rounded">
                                Status: Building
                            </span>
                        </div>
                    )}

                    {/* GENERATION IN-PROGRESS BANNER */}
                    {isGenerating && (
                        <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-4 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-lg bg-sky-500/10 flex items-center justify-center shrink-0">
                                    <Loader2 className="w-5 h-5 text-sky-600 dark:text-sky-400 animate-spin" />
                                </div>
                                <div>
                                    <h4 className="text-sm font-semibold text-foreground">Website Generation in Progress</h4>
                                    <p className="text-xs text-muted-foreground">
                                        {getGenerationStageText(project.status)}
                                    </p>
                                </div>
                            </div>
                            <span className="text-xs font-mono text-sky-600 dark:text-sky-400 bg-sky-500/10 px-2.5 py-1 rounded shrink-0">
                                Generating
                            </span>
                        </div>
                    )}

                    {/* GENERATION FAILED BANNER */}
                    {isFailed && (
                        <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-lg bg-red-500/10 flex items-center justify-center shrink-0">
                                    <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
                                </div>
                                <div>
                                    <h4 className="text-sm font-semibold text-foreground">Website Generation Failed</h4>
                                    <p className="text-xs text-muted-foreground">
                                        Something went wrong while generating this project. You can restart the generation below.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={handleRetryGeneration}
                                disabled={isRetryingGeneration}
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white shadow-sm transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
                            >
                                <RotateCw className={`w-3.5 h-3.5 ${isRetryingGeneration ? 'animate-spin' : ''}`} />
                                {isRetryingGeneration ? 'Restarting...' : 'Restart Generation'}
                            </button>
                        </div>
                    )}

                    {/* KEY METRICS OVERVIEW CARDS */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                        {/* Metric 1: Niche / Type */}
                        <div className="p-4 bg-card rounded-xl border border-border shadow-sm">
                            <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
                                Category
                            </div>
                            <div className="text-base font-semibold text-foreground truncate">
                                {parsedSpecs.description || 'Custom Web Application'}
                            </div>
                            <div className="text-xs text-muted-foreground mt-1 truncate">
                                {parsedSpecs.layout || 'Single Page Layout'}
                            </div>
                        </div>

                        {/* Metric 2: Palette Swatch Mini */}
                        <div className="p-4 bg-card rounded-xl border border-border shadow-sm">
                            <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
                                Color Palette
                            </div>
                            <div className="text-base font-semibold text-foreground truncate">
                                {parsedSpecs.colorPalette || 'Modern Indigo'}
                            </div>
                            <div className="flex items-center gap-1.5 mt-1.5">
                                {colorSwatches.slice(0, 4).map((swatch, idx) => (
                                    <div
                                        key={idx}
                                        className="w-3.5 h-3.5 rounded-full border border-border/80 shadow-xs"
                                        style={{ backgroundColor: swatch.hex }}
                                        title={`${swatch.name}: ${swatch.hex}`}
                                    />
                                ))}
                            </div>
                        </div>

                        {/* Metric 3: Page Size & Lines */}
                        <div className="p-4 bg-card rounded-xl border border-border shadow-sm">
                            <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
                                Generated Code
                            </div>
                            <div className="text-base font-semibold text-foreground">
                                {codeStats.kb} KB
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                                {codeStats.lines} lines of clean HTML5
                            </div>
                        </div>

                        {/* Metric 4: Sections & Assets */}
                        <div className="p-4 bg-card rounded-xl border border-border shadow-sm">
                            <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
                                Components
                            </div>
                            <div className="text-base font-semibold text-foreground">
                                {contentSections.length || 6} Sections
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                                {assetsList.length} Uploaded Assets
                            </div>
                        </div>
                    </div>

                    {/* TABS NAVIGATION */}
                    <div className="flex items-center justify-between border-b border-border">
                        <div className="flex items-center gap-1 overflow-x-auto py-1 scrollbar-none">
                            <button
                                onClick={() => setActiveTab('preview')}
                                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all whitespace-nowrap ${
                                    activeTab === 'preview'
                                        ? 'border-primary text-primary font-semibold'
                                        : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                                }`}
                            >
                                <MonitorSmartphone className="w-4 h-4" />
                                Live Preview
                            </button>

                            <button
                                onClick={() => setActiveTab('specs')}
                                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all whitespace-nowrap ${
                                    activeTab === 'specs'
                                        ? 'border-primary text-primary font-semibold'
                                        : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                                }`}
                            >
                                <Palette className="w-4 h-4" />
                                Design Specs & Architecture
                            </button>

                            <button
                                onClick={() => setActiveTab('assets')}
                                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all whitespace-nowrap ${
                                    activeTab === 'assets'
                                        ? 'border-primary text-primary font-semibold'
                                        : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                                }`}
                            >
                                <ImageIcon className="w-4 h-4" />
                                Assets
                                <span className="ml-1 px-1.5 py-0.5 rounded-full text-xs bg-muted text-muted-foreground">
                                    {assetsList.length}
                                </span>
                            </button>

                            <button
                                onClick={() => setActiveTab('deployments')}
                                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all whitespace-nowrap ${
                                    activeTab === 'deployments'
                                        ? 'border-primary text-primary font-semibold'
                                        : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                                }`}
                            >
                                <Rocket className="w-4 h-4" />
                                Deployments
                                {deploymentsList.length > 0 && (
                                    <span className="ml-1 px-1.5 py-0.5 rounded-full text-xs bg-muted text-muted-foreground">
                                        {deploymentsList.length}
                                    </span>
                                )}
                            </button>

                            <button
                                onClick={() => setActiveTab('code')}
                                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all whitespace-nowrap ${
                                    activeTab === 'code'
                                        ? 'border-primary text-primary font-semibold'
                                        : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                                }`}
                            >
                                <Code2 className="w-4 h-4" />
                                Source Code
                            </button>

                            <button
                                onClick={() => setActiveTab('contact')}
                                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all whitespace-nowrap ${
                                    activeTab === 'contact'
                                        ? 'border-primary text-primary font-semibold'
                                        : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                                }`}
                            >
                                <Mail className="w-4 h-4" />
                                Contact Form
                                {emailer && (
                                    <span className={`ml-1 px-1.5 py-0.5 rounded-full text-xs font-semibold ${
                                        emailer.is_active
                                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
                                            : 'bg-muted text-muted-foreground border border-border'
                                    }`}>
                                        {emailer.is_active ? 'Active' : 'Inactive'}
                                    </span>
                                )}
                            </button>

                            <button
                                onClick={() => setActiveTab('booking')}
                                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all whitespace-nowrap ${
                                    activeTab === 'booking'
                                        ? 'border-primary text-primary font-semibold'
                                        : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                                }`}
                            >
                                <Calendar className="w-4 h-4" />
                                Booking
                                {project.booking_enabled && (
                                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                )}
                                {pendingBookingRequest && !project.booking_enabled && (
                                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                                )}
                            </button>
                        </div>
                    </div>

                    {/* TAB CONTENT AREA */}

                    {/* TAB 1: INTERACTIVE LIVE PREVIEW */}
                    {activeTab === 'preview' && (
                        <div className="flex flex-col gap-4">
                            {/* Device Switcher Toolbar */}
                            <div className="flex flex-wrap items-center justify-between gap-3 p-2.5 bg-card border border-border rounded-xl shadow-xs">
                                <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-lg">
                                    <button
                                        onClick={() => setDeviceMode('desktop')}
                                        className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                                            deviceMode === 'desktop'
                                                ? 'bg-card text-foreground shadow-xs font-semibold'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        <Laptop className="w-3.5 h-3.5" />
                                        Desktop (100%)
                                    </button>

                                    <button
                                        onClick={() => setDeviceMode('tablet')}
                                        className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                                            deviceMode === 'tablet'
                                                ? 'bg-card text-foreground shadow-xs font-semibold'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        <Tablet className="w-3.5 h-3.5" />
                                        Tablet (768px)
                                    </button>

                                    <button
                                        onClick={() => setDeviceMode('mobile')}
                                        className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                                            deviceMode === 'mobile'
                                                ? 'bg-card text-foreground shadow-xs font-semibold'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        <Smartphone className="w-3.5 h-3.5" />
                                        Mobile (375px)
                                    </button>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => setIframeKey((prev) => prev + 1)}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md bg-card border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                        title="Reload Preview"
                                    >
                                        <RotateCw className="w-3.5 h-3.5" />
                                        Reload
                                    </button>

                                    <button
                                        onClick={handleOpenInNewTab}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md bg-card border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                        title="Open in new window"
                                    >
                                        <Maximize2 className="w-3.5 h-3.5" />
                                        Fullscreen
                                    </button>
                                </div>
                            </div>

                            {/* Viewport Frame Container */}
                            <div className="bg-zinc-100 dark:bg-zinc-900/60 p-4 sm:p-8 rounded-2xl border border-border/80 flex items-center justify-center min-h-[680px] overflow-x-auto">
                                {project.html_content ? (
                                    <div
                                        className={`transition-all duration-300 ${
                                            deviceMode === 'desktop'
                                                ? 'w-full h-[760px] rounded-xl border border-border shadow-md overflow-hidden bg-white'
                                                : deviceMode === 'tablet'
                                                ? 'w-[768px] h-[820px] rounded-2xl border-8 border-zinc-800 shadow-2xl overflow-hidden bg-white'
                                                : 'w-[375px] h-[720px] rounded-[40px] border-[10px] border-zinc-900 shadow-2xl overflow-hidden bg-white relative'
                                        }`}
                                    >
                                        {/* Mobile Phone Dynamic Island / Notch */}
                                        {deviceMode === 'mobile' && (
                                            <div className="absolute top-2 left-1/2 -translate-x-1/2 w-24 h-4 bg-zinc-900 rounded-full z-20 pointer-events-none" />
                                        )}

                                        <iframe
                                            key={iframeKey}
                                            srcDoc={project.html_content}
                                            title={project.project_name || 'Website Preview'}
                                            className="w-full h-full border-0 bg-white"
                                            sandbox="allow-scripts allow-same-origin allow-forms"
                                        />
                                    </div>
                                ) : (
                                    <div className="text-center py-24 text-muted-foreground">
                                        <FileCode className="w-12 h-12 mx-auto mb-3 opacity-40" />
                                        <p className="text-base font-medium">No HTML content generated yet</p>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            The website is still being processed by the AI generator.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* TAB 2: DESIGN SPECS & ARCHITECTURE */}
                    {activeTab === 'specs' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Color Palette Swatches */}
                            <div className="p-6 bg-card rounded-xl border border-border shadow-sm">
                                <div className="flex items-center gap-2 mb-4 pb-3 border-b border-border">
                                    <Palette className="w-5 h-5 text-primary" />
                                    <div>
                                        <h3 className="text-base font-semibold text-foreground">Color Palette System</h3>
                                        <p className="text-xs text-muted-foreground">
                                            {parsedSpecs.colorPalette || 'Standard Palette'}
                                        </p>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    {colorSwatches.map((swatch, idx) => (
                                        <div
                                            key={idx}
                                            className="flex items-center justify-between p-3 rounded-lg border border-border hover:border-primary/40 transition-all bg-background group cursor-pointer"
                                            onClick={() => handleCopyHex(swatch.hex)}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div
                                                    className="w-10 h-10 rounded-lg shadow-sm border border-border/80 shrink-0"
                                                    style={{ backgroundColor: swatch.hex }}
                                                />
                                                <div>
                                                    <div className="text-sm font-semibold text-foreground">{swatch.name}</div>
                                                    <div className="text-xs text-muted-foreground">{swatch.role}</div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <span className="font-mono text-xs font-medium px-2 py-1 rounded bg-muted text-foreground">
                                                    {swatch.hex}
                                                </span>
                                                <button
                                                    className="p-1 rounded text-muted-foreground hover:text-foreground opacity-70 group-hover:opacity-100 transition-opacity"
                                                    title="Copy Hex Code"
                                                >
                                                    {copiedHex === swatch.hex ? (
                                                        <Check className="w-4 h-4 text-emerald-500" />
                                                    ) : (
                                                        <Copy className="w-4 h-4" />
                                                    )}
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Typography & Layout */}
                            <div className="space-y-6">
                                {/* Typography Card */}
                                <div className="p-6 bg-card rounded-xl border border-border shadow-sm">
                                    <div className="flex items-center gap-2 mb-4 pb-3 border-b border-border">
                                        <Type className="w-5 h-5 text-primary" />
                                        <div>
                                            <h3 className="text-base font-semibold text-foreground">Typography Hierarchy</h3>
                                            <p className="text-xs text-muted-foreground">
                                                {parsedSpecs.typography || 'Inter & Modern Sans'}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="p-4 rounded-lg bg-background border border-border space-y-3">
                                        <div>
                                            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                                                Heading Specimen (H1 / H2)
                                            </div>
                                            <div className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                                                {project.project_name || 'Modern Digital Experience'}
                                            </div>
                                        </div>
                                        <div>
                                            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                                                Body Copy
                                            </div>
                                            <p className="text-sm text-muted-foreground leading-relaxed">
                                                Engineered for maximum legibility and responsiveness across devices. High contrast ratio adhering to WCAG AA accessibility standards.
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Layout Structure Card */}
                                <div className="p-6 bg-card rounded-xl border border-border shadow-sm">
                                    <div className="flex items-center gap-2 mb-4 pb-3 border-b border-border">
                                        <Layers className="w-5 h-5 text-primary" />
                                        <div>
                                            <h3 className="text-base font-semibold text-foreground">Layout Architecture</h3>
                                            <p className="text-xs text-muted-foreground">
                                                {parsedSpecs.layout || 'Single Page Responsive'}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="p-4 rounded-lg bg-background border border-border">
                                        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                                            Selected Sections ({contentSections.length})
                                        </div>
                                        {contentSections.length > 0 ? (
                                            <div className="flex flex-wrap gap-2">
                                                {contentSections.map((section, i) => (
                                                    <span
                                                        key={i}
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-card border border-border shadow-xs text-foreground"
                                                    >
                                                        {getSectionIcon(section)}
                                                        {section}
                                                    </span>
                                                ))}
                                            </div>
                                        ) : (
                                            <p className="text-xs text-muted-foreground italic">Standard modular sections enabled.</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* TAB 3: PROJECT ASSETS */}
                    {activeTab === 'assets' && (
                        <div className="p-6 bg-card rounded-xl border border-border shadow-sm">
                            <div className="flex items-center justify-between mb-6 pb-3 border-b border-border">
                                <div>
                                    <h3 className="text-base font-semibold text-foreground">Uploaded Project Assets</h3>
                                    <p className="text-xs text-muted-foreground">
                                        Media files and graphics associated with this generated design.
                                    </p>
                                </div>
                                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-muted text-muted-foreground">
                                    {assetsList.length} Total
                                </span>
                            </div>

                            {assetsList.length > 0 ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                                    {assetsList.map((asset) => (
                                        <div
                                            key={asset.id}
                                            className="p-3 bg-background rounded-lg border border-border shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                                        >
                                            <div className="aspect-video bg-muted rounded-md overflow-hidden mb-3 relative flex items-center justify-center">
                                                {asset.url ? (
                                                    <img
                                                        src={asset.url}
                                                        alt={asset.name}
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : (
                                                    <ImageIcon className="w-8 h-8 text-muted-foreground/50" />
                                                )}
                                                <span className="absolute bottom-1.5 right-1.5 text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-black/70 text-white">
                                                    {asset.type || 'IMAGE'}
                                                </span>
                                            </div>

                                            <div className="mb-2">
                                                <div className="text-sm font-medium text-foreground truncate" title={asset.name}>
                                                    {asset.name}
                                                </div>
                                                <div className="text-[11px] text-muted-foreground">
                                                    {asset.created_at ? new Date(asset.created_at).toLocaleDateString() : 'Active Asset'}
                                                </div>
                                            </div>

                                            {asset.url && (
                                                <div className="flex items-center gap-1 pt-2 border-t border-border">
                                                    <button
                                                        onClick={() => handleCopyUrl(asset.url!)}
                                                        className="flex-1 py-1 px-2 text-xs font-medium rounded bg-muted hover:bg-muted/80 text-foreground transition-colors flex items-center justify-center gap-1"
                                                    >
                                                        <Copy className="w-3 h-3" /> Copy URL
                                                    </button>
                                                    <a
                                                        href={asset.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="p-1 rounded text-muted-foreground hover:text-foreground"
                                                        title="Open in new window"
                                                    >
                                                        <ExternalLink className="w-3.5 h-3.5" />
                                                    </a>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-16 text-muted-foreground">
                                    <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-30" />
                                    <h4 className="text-sm font-semibold text-foreground">No Custom Assets Uploaded</h4>
                                    <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                                        This design uses curated high-resolution photography placeholders and SVG graphics embedded directly into the layout.
                                    </p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* TAB 4: DEPLOYMENTS HISTORY */}
                    {activeTab === 'deployments' && (
                        <div className="p-6 bg-card rounded-xl border border-border shadow-sm">
                            <div className="flex items-center justify-between mb-6 pb-3 border-b border-border">
                                <div>
                                    <h3 className="text-base font-semibold text-foreground">Vercel Deployment History</h3>
                                    <p className="text-xs text-muted-foreground">
                                        Audit log of production releases and CDN deployments.
                                    </p>
                                </div>
                                {isDeployed && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        Production Ready
                                    </span>
                                )}
                            </div>

                            {deploymentsList.length > 0 ? (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead>
                                            <tr className="border-b border-border text-xs uppercase font-semibold text-muted-foreground">
                                                <th className="pb-3">Status</th>
                                                <th className="pb-3">Deployment URL</th>
                                                <th className="pb-3">Hash / Version</th>
                                                <th className="pb-3">Deployed At</th>
                                                <th className="pb-3 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border">
                                            {deploymentsList.map((dep) => (
                                                <tr key={dep.id} className="hover:bg-muted/30 transition-colors">
                                                    <td className="py-3">
                                                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                                                            dep.status === 'ready' || dep.status === 'deployed'
                                                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                                                                : dep.status === 'building' || dep.status === 'deploying'
                                                                ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300'
                                                                : 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
                                                        }`}>
                                                            {dep.status === 'ready' ? <CheckCircle2 className="w-3 h-3 text-emerald-500" /> : null}
                                                            {dep.status.toUpperCase()}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 font-mono text-xs text-primary">
                                                        <a href={dep.url} target="_blank" rel="noopener noreferrer" className="hover:underline flex items-center gap-1">
                                                            {dep.url}
                                                            <ExternalLink className="w-3 h-3 opacity-70" />
                                                        </a>
                                                    </td>
                                                    <td className="py-3 font-mono text-xs text-muted-foreground">
                                                        {dep.content_hash ? dep.content_hash.slice(0, 10) : 'v1.0-static'}
                                                    </td>
                                                    <td className="py-3 text-xs text-muted-foreground">
                                                        {new Date(dep.created_at).toLocaleString()}
                                                    </td>
                                                    <td className="py-3 text-right">
                                                        <button
                                                            onClick={() => handleCopyUrl(dep.url)}
                                                            className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                                            title="Copy URL"
                                                        >
                                                            <Copy className="w-3.5 h-3.5" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="text-center py-16 text-muted-foreground">
                                    <Rocket className="w-12 h-12 mx-auto mb-3 opacity-30" />
                                    <h4 className="text-sm font-semibold text-foreground">No External Deployments Recorded</h4>
                                    <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                                        This project has not been deployed to Vercel yet. When ready, click "Edit Page" to preview and launch to your custom Vercel subdomain.
                                    </p>
                                    {!isLocked && (
                                        <Link
                                            href={`/projects/${project.id}/edit`}
                                            className="mt-4 inline-flex items-center px-4 py-2 text-xs font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm"
                                        >
                                            <Edit3 className="w-3.5 h-3.5 mr-1.5" />
                                            Go to Editor & Deploy
                                        </Link>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {/* TAB 5: SOURCE CODE INSPECTOR */}
                    {activeTab === 'code' && (
                        <div className="rounded-xl border border-border shadow-sm overflow-hidden bg-zinc-950 flex flex-col">
                            {/* Code Toolbar */}
                            <div className="flex items-center justify-between px-4 py-3 bg-zinc-900 border-b border-zinc-800 text-xs text-zinc-400">
                                <div className="flex items-center gap-3">
                                    <span className="font-mono text-zinc-200">index.html</span>
                                    <span>•</span>
                                    <span>{codeStats.lines} lines</span>
                                    <span>•</span>
                                    <span>{codeStats.kb} KB</span>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={handleCopyCode}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors font-medium text-xs"
                                    >
                                        {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                        {copiedCode ? 'Copied to Clipboard!' : 'Copy Code'}
                                    </button>

                                    <button
                                        onClick={handleDownloadHtml}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors font-medium text-xs"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        Download .html
                                    </button>
                                </div>
                            </div>

                            {/* Code Viewer */}
                            <div className="p-4 sm:p-6 overflow-auto max-h-[700px] font-mono text-xs sm:text-sm text-zinc-300 leading-relaxed scrollbar-thin">
                                {project.html_content ? (
                                    <pre className="select-all">
                                        <code>{project.html_content}</code>
                                    </pre>
                                ) : (
                                    <div className="text-center py-12 text-zinc-500">
                                        No source code available.
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* TAB 6: CONTACT FORM INTEGRATION */}
                    {activeTab === 'contact' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {emailer ? (
                                <>
                                    {/* Config card */}
                                    <div className="p-6 bg-card rounded-xl border border-border shadow-xs space-y-4">
                                        <div className="flex items-center justify-between pb-3 border-b border-border">
                                            <div className="flex items-center gap-2">
                                                <Mail className="w-5 h-5 text-primary" />
                                                <h3 className="text-base font-semibold text-foreground">Contact Form Status</h3>
                                            </div>
                                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                                                emailer.is_active
                                                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
                                                    : 'bg-muted text-muted-foreground border border-border'
                                            }`}>
                                                {emailer.is_active && <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />}
                                                {emailer.is_active ? 'Active & Receiving Messages' : 'Temporarily Inactive'}
                                            </span>
                                        </div>

                                        <div className="space-y-3 text-sm">
                                            <div>
                                                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider block">Recipient Inbox</span>
                                                <span className="font-semibold text-foreground">{emailer.recipient_email}</span>
                                            </div>

                                            <div>
                                                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider block">Reply Name</span>
                                                <span className="text-foreground">{emailer.reply_name}</span>
                                            </div>

                                            <div>
                                                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider block">Messages Received</span>
                                                <span className="text-lg font-bold text-foreground">{emailer.messages_count ?? 0}</span>
                                            </div>
                                        </div>

                                        <div className="pt-2">
                                            <Link
                                                href={`/projects/${project.id}/contact-messages`}
                                                className="inline-flex items-center justify-center gap-2 w-full px-4 py-2 text-sm font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-all shadow-xs"
                                            >
                                                <Mail className="w-4 h-4" />
                                                View All Contact Messages ({emailer.messages_count ?? 0})
                                            </Link>
                                        </div>
                                    </div>

                                    {/* How it works card */}
                                    <div className="p-6 bg-card rounded-xl border border-border shadow-xs space-y-4">
                                        <div className="flex items-center gap-2 pb-3 border-b border-border">
                                            <CheckCircle2 className="w-5 h-5 text-primary" />
                                            <h3 className="text-base font-semibold text-foreground">How Guest Replies Work</h3>
                                        </div>

                                        <div className="space-y-3 text-xs text-muted-foreground leading-relaxed">
                                            <p>
                                                1. When a guest fills out your website contact form, StudioSync receives the message and forwards an email notification to <strong className="text-foreground">{emailer.recipient_email}</strong>.
                                            </p>
                                            <p>
                                                2. The notification email is configured with the guest&apos;s email address as the <strong className="text-foreground">Reply-To</strong> header.
                                            </p>
                                            <p>
                                                3. When you click <strong className="text-foreground">Reply</strong> in your email client (Gmail, Outlook, Apple Mail), your reply goes directly to the guest without any intermediate steps.
                                            </p>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <div className="md:col-span-2 p-8 bg-card rounded-xl border border-border shadow-xs text-center space-y-4">
                                    <div className="w-12 h-12 rounded-full bg-primary/10 text-primary mx-auto flex items-center justify-center">
                                        <Mail className="w-6 h-6" />
                                    </div>
                                    <div className="max-w-md mx-auto space-y-2">
                                        <h3 className="text-lg font-bold text-foreground">Contact Form Not Connected</h3>
                                        <p className="text-sm text-muted-foreground leading-relaxed">
                                            Your website currently contains a default placeholder contact form. To connect it to your personal or business email inbox, submit an Email Integration request to our team.
                                        </p>
                                    </div>
                                    <div>
                                        <Link
                                            href={`/requests/create?project_id=${project.id}&category=email_integration`}
                                            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-all shadow-sm"
                                        >
                                            <Mail className="w-4 h-4" />
                                            Request Email Integration
                                        </Link>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* TAB 7: BOOKING SYSTEM */}
                    {activeTab === 'booking' && (
                        <div className="space-y-6 animate-in fade-in">
                            {project.booking_enabled ? (
                                <div className="space-y-6">
                                    {/* Active Booking Top Header & Test Link */}
                                    <div className="p-6 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-card to-card border border-emerald-500/30 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xs">
                                        <div className="space-y-2">
                                            <div className="flex items-center gap-2">
                                                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                                    Booking System Active
                                                </span>
                                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                            </div>
                                            <h3 className="text-xl font-bold text-foreground">
                                                Manage Booking System & Offerings
                                            </h3>
                                            <p className="text-xs text-muted-foreground max-w-xl">
                                                Configure what services your site offers, adjust prices, set operating hours, and track appointments. Button placement in the website is managed by your administrator.
                                            </p>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-3">
                                            {bookingPublicUrl ? (
                                                <a
                                                    href={bookingPublicUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold shadow-md transition-all flex items-center gap-2"
                                                >
                                                    <ExternalLink className="w-4 h-4" />
                                                    <span>Test Booking Portal</span>
                                                </a>
                                            ) : (
                                                <span className="px-4 py-2.5 rounded-xl bg-muted text-muted-foreground text-xs font-medium border border-border">
                                                    Portal link initializing...
                                                </span>
                                            )}
                                            {bookingPublicUrl && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(bookingPublicUrl);
                                                        setCopiedBookingUrl(true);
                                                        setTimeout(() => setCopiedBookingUrl(false), 2000);
                                                    }}
                                                    className="px-4 py-2.5 rounded-xl bg-card hover:bg-muted text-foreground border border-border text-xs font-medium transition-colors flex items-center gap-2"
                                                >
                                                    {copiedBookingUrl ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
                                                    <span>{copiedBookingUrl ? 'Link Copied!' : 'Copy Portal Link'}</span>
                                                </button>
                                            )}
                                            <Link
                                                href={`/projects/${project.id}/booking`}
                                                className="px-4 py-2.5 rounded-xl bg-card hover:bg-muted text-foreground border border-border text-xs font-semibold transition-colors flex items-center gap-2 shadow-xs"
                                            >
                                                <Settings className="w-4 h-4 text-primary" />
                                                <span>Full Booking Hub</span>
                                            </Link>
                                        </div>
                                    </div>

                                    {/* Secure Public URL Bar with Info */}
                                    <div className="p-4 rounded-xl bg-card border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xs">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                                            <span className="font-semibold text-foreground shrink-0">Live Portal Link:</span>
                                            <span className="font-mono text-muted-foreground truncate select-all">{bookingPublicUrl}</span>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-muted border border-border text-muted-foreground">
                                                Website integration managed by admin
                                            </span>
                                        </div>
                                    </div>

                                    {/* Sub-Navigation for Booking Management */}
                                    <div className="flex items-center gap-2 border-b border-border pb-3">
                                        <button
                                            type="button"
                                            onClick={() => setBookingSubTab('services')}
                                            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${
                                                bookingSubTab === 'services'
                                                    ? 'bg-primary text-primary-foreground shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                                            }`}
                                        >
                                            <Layers className="w-3.5 h-3.5" />
                                            <span>Services & Pricing ({servicesList.length})</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setBookingSubTab('settings')}
                                            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${
                                                bookingSubTab === 'settings'
                                                    ? 'bg-primary text-primary-foreground shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                                            }`}
                                        >
                                            <Settings className="w-3.5 h-3.5" />
                                            <span>Hours & Settings</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setBookingSubTab('appointments')}
                                            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${
                                                bookingSubTab === 'appointments'
                                                    ? 'bg-primary text-primary-foreground shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                                            }`}
                                        >
                                            <Calendar className="w-3.5 h-3.5" />
                                            <span>Appointments ({bookingsList.length})</span>
                                        </button>
                                    </div>

                                    {/* SUBTAB 1: SERVICES & PRICING */}
                                    {bookingSubTab === 'services' && (
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <h4 className="text-sm font-bold text-foreground">Services Offered</h4>
                                                    <p className="text-xs text-muted-foreground">
                                                        Configure what services this site offers, duration, and guest pricing.
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={openAddServiceModal}
                                                    className="px-3.5 py-2 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-all"
                                                >
                                                    <Plus className="w-3.5 h-3.5" />
                                                    <span>Add Service</span>
                                                </button>
                                            </div>

                                            {servicesList.length === 0 ? (
                                                <div className="p-8 text-center bg-card border border-border rounded-xl">
                                                    <Layers className="w-10 h-10 text-muted-foreground/50 mx-auto mb-2" />
                                                    <h5 className="text-sm font-semibold text-foreground">No services configured</h5>
                                                    <p className="text-xs text-muted-foreground mt-1 mb-4">
                                                        Add your first service to let guests book appointments on your site.
                                                    </p>
                                                    <button
                                                        type="button"
                                                        onClick={openAddServiceModal}
                                                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
                                                    >
                                                        Add Your First Service
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    {servicesList.map((srv: any) => (
                                                        <div
                                                            key={srv.id}
                                                            className="p-5 rounded-xl bg-card border border-border shadow-xs flex flex-col justify-between gap-4"
                                                        >
                                                            <div className="space-y-2">
                                                                <div className="flex items-start justify-between gap-2">
                                                                    <div>
                                                                        <h5 className="text-sm font-bold text-foreground">{srv.name}</h5>
                                                                        {srv.description && (
                                                                            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                                                                {srv.description}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                    <span
                                                                        className={`px-2 py-0.5 rounded text-[11px] font-semibold border shrink-0 ${
                                                                            srv.is_active
                                                                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                                                                                : 'bg-muted border-border text-muted-foreground'
                                                                        }`}
                                                                    >
                                                                        {srv.is_active ? 'Active' : 'Inactive'}
                                                                    </span>
                                                                </div>

                                                                <div className="flex flex-wrap items-center gap-3 pt-2 text-xs">
                                                                    <span className="flex items-center gap-1 text-muted-foreground">
                                                                        <Clock className="w-3.5 h-3.5 text-primary" />
                                                                        <span>{srv.duration_minutes} mins</span>
                                                                    </span>
                                                                    <span className="flex items-center gap-1 font-semibold text-foreground">
                                                                        <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
                                                                        <span>{Number(srv.price).toFixed(2)} {srv.currency || 'USD'}</span>
                                                                    </span>
                                                                </div>
                                                            </div>

                                                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditServiceModal(srv)}
                                                                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-background hover:bg-muted border border-border text-foreground transition-colors flex items-center gap-1"
                                                                >
                                                                    <Edit3 className="w-3 h-3 text-muted-foreground" />
                                                                    <span>Edit</span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDeleteService(srv.id)}
                                                                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-destructive/10 hover:bg-destructive/20 text-destructive transition-colors flex items-center gap-1"
                                                                >
                                                                    <Trash2 className="w-3 h-3" />
                                                                    <span>Delete</span>
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* SUBTAB 2: HOURS & SETTINGS */}
                                    {bookingSubTab === 'settings' && (
                                        <form onSubmit={handleBookingSettingsSubmit} className="p-6 bg-card border border-border rounded-xl shadow-xs space-y-6">
                                            <div>
                                                <h4 className="text-sm font-bold text-foreground">Operating Schedule & Settings</h4>
                                                <p className="text-xs text-muted-foreground mt-0.5">
                                                    Set your operating hours, open days, and notification email for appointments.
                                                </p>
                                            </div>

                                            {/* Notification Email */}
                                            <div className="space-y-1.5">
                                                <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                                    Booking Notification Email
                                                </label>
                                                <input
                                                    type="email"
                                                    required
                                                    value={bookingSettingsForm.data.booking_notification_email}
                                                    onChange={(e) => bookingSettingsForm.setData('booking_notification_email', e.target.value)}
                                                    placeholder="e.g. notifications@example.com"
                                                    className="w-full max-w-md px-3.5 py-2 bg-background border border-border rounded-lg text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/50"
                                                />
                                                {bookingSettingsForm.errors.booking_notification_email && (
                                                    <p className="text-xs text-destructive">{bookingSettingsForm.errors.booking_notification_email}</p>
                                                )}
                                            </div>

                                            {/* Operating Hours */}
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md">
                                                <div className="space-y-1.5">
                                                    <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                                        Start Time
                                                    </label>
                                                    <input
                                                        type="time"
                                                        required
                                                        value={bookingSettingsForm.data.booking_settings.start_time}
                                                        onChange={(e) =>
                                                            bookingSettingsForm.setData('booking_settings', {
                                                                ...bookingSettingsForm.data.booking_settings,
                                                                start_time: e.target.value,
                                                            })
                                                        }
                                                        className="w-full px-3.5 py-2 bg-background border border-border rounded-lg text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/50"
                                                    />
                                                    {bookingSettingsForm.errors['booking_settings.start_time'] && (
                                                        <p className="text-xs text-destructive">{bookingSettingsForm.errors['booking_settings.start_time']}</p>
                                                    )}
                                                </div>
                                                <div className="space-y-1.5">
                                                    <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                                        End Time
                                                    </label>
                                                    <input
                                                        type="time"
                                                        required
                                                        value={bookingSettingsForm.data.booking_settings.end_time}
                                                        onChange={(e) =>
                                                            bookingSettingsForm.setData('booking_settings', {
                                                                ...bookingSettingsForm.data.booking_settings,
                                                                end_time: e.target.value,
                                                            })
                                                        }
                                                        className="w-full px-3.5 py-2 bg-background border border-border rounded-lg text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/50"
                                                    />
                                                    {bookingSettingsForm.errors['booking_settings.end_time'] && (
                                                        <p className="text-xs text-destructive">{bookingSettingsForm.errors['booking_settings.end_time']}</p>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Open Days */}
                                            <div className="space-y-2">
                                                <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                                    Open Days
                                                </label>
                                                <div className="flex flex-wrap gap-2">
                                                    {[
                                                        { id: 1, label: 'Mon' },
                                                        { id: 2, label: 'Tue' },
                                                        { id: 3, label: 'Wed' },
                                                        { id: 4, label: 'Thu' },
                                                        { id: 5, label: 'Fri' },
                                                        { id: 6, label: 'Sat' },
                                                        { id: 7, label: 'Sun' },
                                                    ].map((day) => {
                                                        const currentDays = bookingSettingsForm.data.booking_settings?.days || [];
                                                        const isChosen = currentDays.includes(day.id);
                                                        return (
                                                            <button
                                                                type="button"
                                                                key={day.id}
                                                                onClick={() => toggleBookingSettingsDay(day.id)}
                                                                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all ${
                                                                    isChosen
                                                                        ? 'bg-primary border-primary text-primary-foreground shadow-xs'
                                                                        : 'bg-background border-border text-muted-foreground hover:text-foreground hover:bg-muted'
                                                                }`}
                                                            >
                                                                {day.label}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                                {(bookingSettingsForm.data.booking_settings?.days || []).length === 0 && (
                                                    <p className="text-xs text-amber-500 mt-1">
                                                        Currently closed on all days (no slots will be available for booking).
                                                    </p>
                                                )}
                                                {bookingSettingsForm.errors['booking_settings.days'] && (
                                                    <p className="text-xs text-destructive">{bookingSettingsForm.errors['booking_settings.days']}</p>
                                                )}
                                            </div>

                                            <div className="pt-2">
                                                <button
                                                    type="submit"
                                                    disabled={bookingSettingsForm.processing}
                                                    className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm disabled:opacity-50 transition-all"
                                                >
                                                    {bookingSettingsForm.processing ? 'Saving...' : 'Save Settings'}
                                                </button>
                                            </div>
                                        </form>
                                    )}

                                    {/* SUBTAB 3: APPOINTMENTS */}
                                    {bookingSubTab === 'appointments' && (
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <h4 className="text-sm font-bold text-foreground">Appointments for {project.project_name}</h4>
                                                    <p className="text-xs text-muted-foreground">
                                                        Recent guest reservations submitted through your booking portal.
                                                    </p>
                                                </div>
                                                <Link
                                                    href="/bookings"
                                                    className="px-3.5 py-1.5 text-xs font-medium text-foreground bg-card border border-border hover:bg-muted rounded-lg transition-colors flex items-center gap-1.5"
                                                >
                                                    <Calendar className="w-3.5 h-3.5 text-primary" />
                                                    <span>View Central Hub</span>
                                                </Link>
                                            </div>

                                            {bookingsList.length === 0 ? (
                                                <div className="p-8 text-center bg-card border border-border rounded-xl">
                                                    <Calendar className="w-10 h-10 text-muted-foreground/50 mx-auto mb-2" />
                                                    <h5 className="text-sm font-semibold text-foreground">No appointments yet</h5>
                                                    <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                                                        Guest reservations for this website will appear here. Click &quot;Test Booking Portal&quot; above to create a test reservation.
                                                    </p>
                                                </div>
                                            ) : (
                                                <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-xs">
                                                    <table className="w-full text-left text-xs">
                                                        <thead className="bg-muted/50 border-b border-border text-muted-foreground uppercase tracking-wider font-semibold">
                                                            <tr>
                                                                <th className="py-3 px-4">Guest</th>
                                                                <th className="py-3 px-4">Service</th>
                                                                <th className="py-3 px-4">Date & Time</th>
                                                                <th className="py-3 px-4">Status</th>
                                                                <th className="py-3 px-4 text-right">Actions</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-border">
                                                            {bookingsList.map((b: any) => (
                                                                <tr key={b.id} className="hover:bg-muted/30 transition-colors">
                                                                    <td className="py-3 px-4">
                                                                        <div className="font-semibold text-foreground">{b.customer_name}</div>
                                                                        <div className="text-[11px] text-muted-foreground">{b.customer_email}</div>
                                                                    </td>
                                                                    <td className="py-3 px-4 text-foreground">
                                                                        {b.booking_service?.name || b.bookingService?.name || 'Standard Appointment'}
                                                                    </td>
                                                                    <td className="py-3 px-4 text-muted-foreground whitespace-nowrap">
                                                                        {b.booking_date} at {b.booking_time?.slice(0, 5)}
                                                                    </td>
                                                                    <td className="py-3 px-4">
                                                                        <span
                                                                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                                                                b.status === 'confirmed'
                                                                                    ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                                                                                    : b.status === 'completed'
                                                                                    ? 'bg-indigo-500/10 text-indigo-500 border border-indigo-500/20'
                                                                                    : 'bg-destructive/10 text-destructive border border-destructive/20'
                                                                            }`}
                                                                        >
                                                                            {b.status}
                                                                        </span>
                                                                    </td>
                                                                    <td className="py-3 px-4 text-right">
                                                                        {b.status === 'confirmed' && (
                                                                            <div className="flex items-center justify-end gap-1.5">
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => handleUpdateBookingStatus(b.id, 'completed')}
                                                                                    className="px-2.5 py-1 text-[11px] font-medium rounded bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 transition-colors"
                                                                                >
                                                                                    Complete
                                                                                </button>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => handleUpdateBookingStatus(b.id, 'cancelled')}
                                                                                    className="px-2.5 py-1 text-[11px] font-medium rounded bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors"
                                                                                >
                                                                                    Cancel
                                                                                </button>
                                                                            </div>
                                                                        )}
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ) : pendingBookingRequest ? (
                                <div className="p-8 rounded-2xl bg-amber-500/5 border border-amber-500/20 text-center max-w-xl mx-auto space-y-4">
                                    <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
                                        <RotateCw className="w-6 h-6 animate-spin" />
                                    </div>
                                    <div className="space-y-1">
                                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                                            Request Under Admin Review
                                        </span>
                                        <h3 className="text-lg font-bold text-foreground mt-2">
                                            Booking System Pending Activation
                                        </h3>
                                        <p className="text-xs text-muted-foreground max-w-md mx-auto">
                                            Your request is being configured by our admin team. Once approved, the booking portal and self-management hub will activate automatically.
                                        </p>
                                    </div>

                                    {pendingIntake && (
                                        <div className="p-4 rounded-xl bg-card border border-border text-left space-y-2 mt-4 text-xs">
                                            <div className="font-semibold text-foreground flex items-center justify-between">
                                                <span>Requested Configuration</span>
                                                <span className="text-[11px] text-amber-500 font-medium">Pending Approval</span>
                                            </div>
                                            {pendingIntake.notification_email && (
                                                <p className="text-muted-foreground">
                                                    • Alert Email: <span className="font-mono text-foreground">{pendingIntake.notification_email}</span>
                                                </p>
                                            )}
                                            {pendingIntake.services && pendingIntake.services.length > 0 && (
                                                <div className="mt-2 space-y-1">
                                                    <span className="text-[11px] text-muted-foreground uppercase font-semibold">
                                                        Requested Services ({pendingIntake.services.length}):
                                                    </span>
                                                    <ul className="pl-4 list-disc text-muted-foreground space-y-0.5">
                                                        {pendingIntake.services.map((svc: any, idx: number) => (
                                                            <li key={idx}>
                                                                <span className="text-foreground font-medium">{svc.name}</span>
                                                                {' — '}${Number(svc.price).toFixed(2)} ({svc.duration_minutes} mins)
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="p-8 sm:p-12 rounded-2xl bg-card border border-border shadow-sm text-center max-w-2xl mx-auto space-y-6">
                                    <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
                                        <Calendar className="w-8 h-8" />
                                    </div>
                                    <div className="space-y-2">
                                        <h3 className="text-xl font-bold text-foreground">
                                            Add Direct Online Booking to {project.project_name}
                                        </h3>
                                        <p className="text-xs sm:text-sm text-muted-foreground max-w-lg mx-auto">
                                            Allow visitors to view your services, check real-time open slots, and schedule appointments directly on your site.
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
                                        <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60">
                                            <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                                <span>Dynamic Slots</span>
                                            </div>
                                            <p className="text-[11px] text-muted-foreground mt-1">
                                                Zero double bookings. Automatically calculates availability.
                                            </p>
                                        </div>
                                        <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60">
                                            <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                                <span>Self-Managed</span>
                                            </div>
                                            <p className="text-[11px] text-muted-foreground mt-1">
                                                Update service prices and durations at any time.
                                            </p>
                                        </div>
                                        <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60">
                                            <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                                <span>Instant Alerts</span>
                                            </div>
                                            <p className="text-[11px] text-muted-foreground mt-1">
                                                Get notified immediately when a guest books a slot.
                                            </p>
                                        </div>
                                    </div>

                                    <div>
                                        <button
                                            type="button"
                                            onClick={() => setIsRequestModalOpen(true)}
                                            className="px-6 py-3 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm shadow-md transition-all inline-flex items-center gap-2"
                                        >
                                            <Calendar className="w-4 h-4" />
                                            <span>Request Booking Feature</span>
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                </div>
            </div>

            {/* Client Booking Feature Request Modal */}
            <RequestModal
                projectId={project.id}
                projectName={project.project_name}
                userEmail={currentUserEmail}
                isOpen={isRequestModalOpen}
                onClose={() => setIsRequestModalOpen(false)}
            />

            {/* Service Modal for Adding / Editing Booking Services */}
            {serviceModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs">
                    <div className="relative w-full max-w-lg p-6 bg-card border border-border rounded-2xl shadow-xl space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-border">
                            <h3 className="text-base font-bold text-foreground">
                                {editingService ? 'Edit Service' : 'Add New Service'}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setServiceModalOpen(false)}
                                className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleServiceSubmit} className="space-y-4">
                            <div className="space-y-1.5">
                                <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                    Service Name *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={serviceForm.data.name}
                                    onChange={(e) => serviceForm.setData('name', e.target.value)}
                                    placeholder="e.g. Initial Consultation, Haircut, 1-on-1 Coaching"
                                    className="w-full px-3.5 py-2 bg-background border border-border rounded-lg text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/50"
                                />
                                {serviceForm.errors.name && (
                                    <p className="text-xs text-destructive">{serviceForm.errors.name}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                    Description (Optional)
                                </label>
                                <textarea
                                    rows={3}
                                    value={serviceForm.data.description}
                                    onChange={(e) => serviceForm.setData('description', e.target.value)}
                                    placeholder="Brief overview of what is included in this appointment session..."
                                    className="w-full px-3.5 py-2 bg-background border border-border rounded-lg text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/50"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                        Duration (Minutes) *
                                    </label>
                                    <input
                                        type="number"
                                        required
                                        min={5}
                                        max={480}
                                        step={5}
                                        value={serviceForm.data.duration_minutes}
                                        onChange={(e) => serviceForm.setData('duration_minutes', Number(e.target.value))}
                                        className="w-full px-3.5 py-2 bg-background border border-border rounded-lg text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/50"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                        Price *
                                    </label>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">$</span>
                                        <input
                                            type="number"
                                            required
                                            min={0}
                                            step={0.01}
                                            value={serviceForm.data.price}
                                            onChange={(e) => serviceForm.setData('price', Number(e.target.value))}
                                            className="w-full pl-7 pr-3 py-2 bg-background border border-border rounded-lg text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/50"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                                <input
                                    type="checkbox"
                                    id="is_active_checkbox"
                                    checked={serviceForm.data.is_active}
                                    onChange={(e) => serviceForm.setData('is_active', e.target.checked)}
                                    className="rounded border-border text-primary focus:ring-primary"
                                />
                                <label htmlFor="is_active_checkbox" className="text-xs text-foreground font-medium select-none">
                                    Active and available for guest booking
                                </label>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-4 border-t border-border">
                                <button
                                    type="button"
                                    onClick={() => setServiceModalOpen(false)}
                                    className="px-4 py-2 text-xs font-medium rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={serviceForm.processing}
                                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs disabled:opacity-50 transition-colors"
                                >
                                    {serviceForm.processing ? 'Saving...' : editingService ? 'Save Changes' : 'Create Service'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
