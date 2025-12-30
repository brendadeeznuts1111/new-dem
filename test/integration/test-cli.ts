#!/usr/bin/env bun

// Minimal test CLI
console.log("Testing CLI...");

// CLI Configuration
interface CLIOptions {
  verbose: boolean;
  quiet: boolean;
  json: boolean;
}

// Parse CLI flags
function parseFlags(args: string[]): { command: string; options: CLIOptions; args: string[] } {
  const options: CLIOptions = {
    verbose: false,
    quiet: false,
    json: false
  };

  const remainingArgs: string[] = [];
  let command = '';

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case '-v':
      case '--verbose':
        options.verbose = true;
        break;
      case '-q':
      case '--quiet':
        options.quiet = true;
        break;
      case '--json':
        options.json = true;
        break;
      default:
        if (!arg.startsWith('-') && !command) {
          command = arg;
        } else {
          remainingArgs.push(arg);
        }
        break;
    }
  }

  return { command, options, args: remainingArgs };
}

class TestPlugin {
  async run(args: string[]) {
    const { command, options, args: cmdArgs } = parseFlags(args);
    console.log(`Command: ${command}`);
    console.log(`Options:`, options);
    console.log(`Args:`, cmdArgs);
  }
}

const plugin = new TestPlugin();
const args = process.argv.slice(2);
plugin.run(args);