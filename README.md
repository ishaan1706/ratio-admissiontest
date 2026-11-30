# ratio-lnat
Ratio — LNAT study app for UK law school applicants (Section A simulator + Section B essay studio)

## SAT Math calculator

For an embedded calculator on GitHub Pages, configure the repository Actions variable
`VITE_DESMOS_API_KEY` with a [Desmos production key](https://www.desmos.com/my-api)
authorized for the deployment origin. Vite includes this client-side key in the
static bundle. For local development, set the same environment variable with a
development key. The calculator loads when opened; without a usable key or if the
script fails, the panel links to the standalone Desmos calculator instead.
