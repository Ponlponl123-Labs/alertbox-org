@Library('ci-cd-jenkins-lib@main') _

standardAppPipelineManaged_v3(
    appName: 'alertbox-org',
    orgName: 'Ponlponl123-Labs',
    gitOpsRepo: 'Ponlponl123/.gitops',
    branchName: 'main',
    gitopsProtocol: 'git@',
    gitopsCreds: 'github-ponlponl123-ssh-gitops',
    registryCache: true,

    monoRepo: [
        api: [
            path: 'apps/api',
            context: '.',
            dockerfile: 'apps/api/Dockerfile',
            imageRepo: 'alertbox-org-api',
            watchPaths: ['apps/api/', 'package.json', 'bun.lock'],
            bumpIncludes: [
                [file: 'api-deployment',    path: 'app/alertbox-org/'],
                [file: 'api-migration-job', path: 'app/alertbox-org/']
            ],
        ],
        web: [
            path: 'apps/web',
            context: '.',
            dockerfile: 'apps/web/Dockerfile',
            imageRepo: 'alertbox-org-webapp',
            watchPaths: ['apps/web/', 'apps/api/src/routes/', 'package.json', 'bun.lock'],
            deploymentName: 'webapp-deployment',
            deploymentFilePath: 'app/alertbox-org/',
        ],
    ]
)
