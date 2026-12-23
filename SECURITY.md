# Security

This agent acts inside your team's tools, so it is built to do as little as possible.

## What the agent can do

- **Only two actions in your task tool:** create a card and change its status. The MCP adapter refuses any other tool, even if the server offers it (delete, edit members, read other projects...). The allowed tools are the ones named in your recipe.
- **It never deletes anything.**

## Keys and tokens

- Keys never go in a recipe or in the code. Recipes refer to them as `{{env.NAME}}` and read them from environment variables.
- Put them in a `.env` file (ignored by git) or in your host's secret settings. `.env.example` lists the names, with no values.
- A local MCP server only receives `PATH`, `HOME` and the variables its recipe passes, not your whole environment.
- Give each token the **smallest access** your tool allows: one project or board, write access to tasks only.

## Recipes from others

A recipe decides which tools the agent may call. Before using a recipe you did not write, read it: check the two tool names and where the arguments go. Recipes marked `"verified": false` are starting points that have not been tested against the real server yet.

## Reporting a problem

Found a security issue? Please open a GitHub issue without sensitive details, or contact me through [my portfolio](https://marcelo-porto.vercel.app), and I will reply as soon as I can.
