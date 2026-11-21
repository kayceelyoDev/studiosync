<?php

namespace App\Http\Controllers;

use App\Enums\ProjectStatus;
use App\Http\Requests\PreferenceFormRequest;
use App\Jobs\GenerateWebsiteJob;
use App\Models\AssetFolder;
use App\Models\ClientRequest;
use App\Models\Project;
use App\Models\ProjectAsset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Inertia\Inertia;

class GenerateAiPromtPage extends Controller
{
    public function index(Request $request)
    {
        return Inertia::render('GenerateAiPrompt/Index');
    }

    public function showProject()
    {
        if (! auth()->user()) {
            abort(401);
        }

        if (auth()->user()->hasRole('admin') || auth()->user()->hasRole('super_admin')) {
            return redirect()->route('admin.dashboard');
        }

        $data = Project::select('id', 'workspace_id', 'project_name', 'status', 'project_url', 'deployment_status', 'vercel_project_name', 'created_at')
            ->where('user_id', Auth::user()->id)
            ->orderBy('created_at', 'desc')
            ->get();

        return Inertia::render('dashboard', [
            'projects' => $data,
        ]);
    }

    public function show(Project $project)
    {
        if ($project->user_id !== auth()->id()) {
            abort(403);
        }

        $project->load([
            'workspace:id,name,slug',
            'projectAssets',
            'deployments' => fn ($query) => $query->latest()->limit(10),
            'contactEmailer' => fn ($query) => $query->withCount('messages'),
            'bookingServices' => fn ($query) => $query->orderBy('is_active', 'desc')->orderBy('name'),
            'bookings' => fn ($query) => $query->with('bookingService')->orderByDesc('booking_date')->orderByDesc('booking_time')->limit(10),
            'clientRequests' => fn ($query) => $query->latest(),
        ]);

        return Inertia::render('Project/Show', [
            'project' => $project,
        ]);
    }

    public function generatePrompt(PreferenceFormRequest $request)
    {
        $data = $request->validated();

        $project = DB::transaction(function () use ($data, $request) {
            $project = Project::create([
                'workspace_id' => $data['workspace_id'] ?? null,
                'user_id' => auth()->id(),
                'project_name' => $data['project_name'] ?? 'Untitled',
                'preferences' => $data['preferences'] ?? [],
                'status' => 'pending',
            ]);

            $uploadedFiles = $request->file('assets');
            if (! empty($uploadedFiles) && is_array($uploadedFiles)) {
                $folder = AssetFolder::firstOrCreate([
                    'project_id' => $project->id,
                    'name' => 'Uploads',
                ]);

                $assetInputs = $request->input('assets', []);

                foreach ($uploadedFiles as $index => $assetFileEntry) {
                    $file = is_array($assetFileEntry) ? ($assetFileEntry['file'] ?? null) : $assetFileEntry;
                    if (! $file || ! $file->isValid()) {
                        continue;
                    }

                    $assetMeta = $assetInputs[$index] ?? [];
                    $section = $assetMeta['section'] ?? 'General';
                    $purpose = ($assetMeta['purpose'] ?? '') === 'Other'
                        ? ($assetMeta['custom_purpose'] ?? 'Other')
                        : ($assetMeta['purpose'] ?? 'Image');
                    $notes = ! empty($assetMeta['description']) ? ' - '.$assetMeta['description'] : '';
                    $description = "[Section: {$section}] {$purpose}{$notes}";

                    $path = $file->store("projects/{$project->id}/assets", 'r2');

                    ProjectAsset::create([
                        'project_id' => $project->id,
                        'asset_folder_id' => $folder->id,
                        'name' => $file->getClientOriginalName(),
                        'description' => $description,
                        'type' => 'image',
                        'path' => $path,
                        'disk' => 'r2',
                    ]);
                }
            }

            return $project;
        });

        GenerateWebsiteJob::dispatch($project);

        return response()->json([
            'success' => true,
            'project_id' => $project->id,
            'message' => 'Your website is being generated!',
        ]);
    }

    public function checkStatus(Project $project)
    {
        if ($project->user_id !== auth()->id()) {
            abort(403);
        }

        $statusValue = $project->status instanceof \BackedEnum
            ? $project->status->value
            : (string) ($project->status ?? 'pending');

        return response()->json([
            'status' => $statusValue,
            'html_content' => $statusValue === 'completed' ? $project->html_content : null,
        ]);
    }

    /**
     * Restart website generation for a project whose previous generation failed.
     */
    public function retryGeneration(Request $request, Project $project): JsonResponse|RedirectResponse
    {
        if ($project->user_id !== auth()->id()) {
            abort(403);
        }

        if ($project->isDeployed() || $project->isDeploying()) {
            return $this->retryResponse($request, false, 'Deployed projects cannot be regenerated.', 423, 'error');
        }

        $generatingStatuses = [
            ProjectStatus::Pending,
            ProjectStatus::GeneratingHtml,
            ProjectStatus::ReviewingHtml,
            ProjectStatus::InProgress,
        ];

        if (in_array($project->status, $generatingStatuses, true)) {
            return $this->retryResponse($request, false, 'Project generation is already in progress.', 409, 'info');
        }

        if ($project->status !== ProjectStatus::Failed) {
            return $this->retryResponse($request, false, 'Only failed generations can be restarted.', 422, 'error');
        }

        $project->update([
            'status' => ProjectStatus::Pending->value,
            'generated_prompt' => null,
            'html_content' => null,
        ]);

        GenerateWebsiteJob::dispatch($project);

        return $this->retryResponse(
            $request,
            true,
            'Website generation has been restarted.',
            200,
            'success',
            [
                'project_id' => $project->id,
                'status' => ProjectStatus::Pending->value,
            ]
        );
    }

    /**
     * @param  array<string, mixed>  $extra
     */
    private function retryResponse(
        Request $request,
        bool $success,
        string $message,
        int $statusCode,
        string $toastType,
        array $extra = []
    ): JsonResponse|RedirectResponse {
        if ($request->expectsJson()) {
            return response()->json([
                'success' => $success,
                'message' => $message,
                ...$extra,
            ], $statusCode);
        }

        Inertia::flash('toast', ['type' => $toastType, 'message' => $message]);

        return back();
    }

    public function edit(Project $project)
    {
        $user = auth()->user();
        $isAdmin = $user && ($user->hasRole('admin') || $user->hasRole('super_admin'));
        if ($project->user_id !== auth()->id() && ! $isAdmin) {
            abort(403);
        }

        $requestId = request()->integer('request_id');
        $clientRequest = $requestId ? ClientRequest::find($requestId) : null;

        $project->load([
            'user:id,name,email',
            'workspace:id,name',
            'projectAssets' => fn ($query) => $query->latest(),
            'contactEmailer',
        ]);

        $initialAssets = $project->projectAssets->map(function ($asset) {
            return [
                'id' => $asset->id,
                'project_id' => $asset->project_id,
                'asset_folder_id' => $asset->asset_folder_id,
                'name' => $asset->name,
                'description' => $asset->description,
                'type' => $asset->type,
                'path' => $asset->path,
                'disk' => $asset->disk,
                'url' => $asset->url,
                'created_at' => $asset->created_at?->toIso8601String(),
                'updated_at' => $asset->updated_at?->toIso8601String(),
            ];
        });

        return Inertia::render('Project/Edit', [
            'project' => $project,
            'initialAssets' => $initialAssets,
            'clientRequest' => $clientRequest ? [
                'id' => $clientRequest->id,
                'category' => $clientRequest->category->value,
                'category_label' => $clientRequest->category->label(),
                'title' => $clientRequest->title,
                'description' => $clientRequest->description,
                'status' => $clientRequest->status->value,
            ] : null,
        ]);
    }

    public function update(Request $request, Project $project): JsonResponse|RedirectResponse
    {
        $user = auth()->user();
        $isAdmin = $user && ($user->hasRole('admin') || $user->hasRole('super_admin'));
        if ($project->user_id !== auth()->id() && ! $isAdmin) {
            abort(403);
        }

        if ($project->isDeployed() && ! $isAdmin) {
            if ($request->expectsJson() || $request->wantsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => 'This project is deployed to Vercel and is permanently locked from further editing.',
                    'project_url' => $project->project_url,
                ], 423);
            }

            return back()->with('error', 'This project is deployed to Vercel and is permanently locked from editing.');
        }

        $htmlContent = $request->input('html_content')
            ?? $request->json('html_content')
            ?? $request->input('html')
            ?? $request->json('html');

        // Fallback to raw request body if JSON mapping was delayed and htmlContent is null
        if ($htmlContent === null) {
            $raw = $request->getContent();
            if ($raw && str_starts_with(trim($raw), '{')) {
                $decoded = json_decode($raw, true);
                $htmlContent = $decoded['html_content'] ?? $decoded['html'] ?? null;
            } elseif ($raw && (str_contains($raw, '<html') || str_contains($raw, '<!DOCTYPE') || str_contains($raw, '<body') || str_contains($raw, '<section'))) {
                $htmlContent = $raw;
            }
        }

        $projectName = $request->input('project_name')
            ?? $request->json('project_name')
            ?? $project->project_name;

        $validator = Validator::make([
            'html_content' => $htmlContent,
            'project_name' => $projectName,
        ], [
            'html_content' => ['required', 'string'],
            'project_name' => ['nullable', 'string', 'max:255'],
        ]);

        if ($validator->fails()) {
            if ($request->expectsJson() || $request->wantsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => $validator->errors()->first(),
                    'errors' => $validator->errors(),
                ], 422);
            }

            return back()->withErrors($validator);
        }

        $project->updateHtmlContent(
            $htmlContent,
            $projectName
        );

        if ($request->expectsJson() || $request->wantsJson()) {
            return response()->json([
                'success' => true,
                'message' => 'Project saved successfully.',
                'project' => $project,
            ]);
        }

        return back()->with('success', 'Project saved successfully.');
    }
}
