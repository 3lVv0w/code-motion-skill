import { resolve } from "node:path"
import { Config } from "@remotion/cli/config"
import { createLocalProjectsWebpackOverride } from "./scripts/remotion-webpack"

const tutorialRoot = resolve(process.cwd())
Config.overrideWebpackConfig(createLocalProjectsWebpackOverride(tutorialRoot))
