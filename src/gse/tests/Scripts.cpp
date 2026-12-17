#include "GSE.h"

#include <filesystem>

#include "mocks/Mocks.h"

#include "gse/GSE.h"
#include "gse/Exception.h"
#include "gse/context/GlobalContext.h"
#include "gse/parser/Parser.h"
#include "gse/runner/Runner.h"
#include "gse/program/Program.h"
#include "gse/Async.h"
#include "config/Config.h"
#include "task/gsetests/GSETests.h"
#include "util/FS.h"
#include "util/String.h"
#include "gse/ExecutionPointer.h"
#include "gc/Space.h"
#include "engine/Engine.h"

namespace gse {
namespace tests {

void AddScriptsTests( task::gsetests::GSETests* task ) {

	const std::string tests_path = util::FS::GeneratePath(
		{
			".",
			"GLSMAC_data",
			"tests",
		}, GSE::PATH_SEPARATOR
	);

	const auto* c = g_engine->GetConfig();
	if ( !c->HasDebugFlag( config::Config::DF_GSE_TESTS_SCRIPT ) ) {
		task->AddTest(
			"check if " + tests_path + " directory exists",
			GT( tests_path ) {
				if ( !util::FS::DirectoryExists( tests_path, GSE::PATH_SEPARATOR ) ) {
					GT_FAIL( "directory " + tests_path + " does not exist" );
				}
				GT_OK();
			}
		);
	}
	std::vector< std::string > scripts = {};
	if ( c->HasDebugFlag( config::Config::DF_GSE_TESTS_SCRIPT ) ) {
		// Name the script the way the full suite does, so that tests which compare their own path (the stack
		// traces in exceptions.gls.js) pass however the path was spelled: any separator, drive letter and file
		// name case, "." and ".." parts. An explicitly named script is run even when its name starts with an
		// underscore. GSE separates directories with '/', so any other script is handed to it in that spelling.
		const auto& script = c->GetGSETestsScript();
		std::string canonical = "";
		std::error_code ec;
		for ( const auto& it : util::FS::ListDirectory( tests_path, true, GSE::PATH_SEPARATOR ) ) {
			if ( std::filesystem::equivalent( script, it, ec ) ) {
				canonical = it;
				break;
			}
		}
		scripts.push_back(
			canonical.empty()
				? util::FS::ConvertPath( script, GSE::PATH_SEPARATOR )
				: canonical
		);
	}
	else {
		for ( const auto& script : util::FS::ListDirectory( tests_path, true, GSE::PATH_SEPARATOR ) ) {
			if ( script.substr( 0, tests_path.size() + 2 ) == tests_path + GSE::PATH_SEPARATOR + "_" ) {
				continue; // these should not be tested directly (i.e. includes)
			}
			scripts.push_back( script );
		}
	}
	if ( scripts.empty() ) {
		task->AddTest(
			"run at least one test script",
			GT( tests_path ) {
				GT_FAIL( "no test scripts were selected from " + tests_path );
			}
		);
	}
	for ( const auto& script : scripts ) {
		task->AddTest(
			"testing " + script,
			GT( script ) {
				auto* gc_space = gse->GetGCSpace();

				parser::Parser* parser = nullptr;
				runner::Runner* runner = nullptr;
				const program::Program* program = nullptr;
				context::GlobalContext* context = nullptr;

				std::string last_error = "";
				try {
					const auto source = util::FS::ReadTextFile( script, GSE::PATH_SEPARATOR );
					parser = gse->GetParser( script, source );
					context = gse->CreateGlobalContext( script );
					mocks::AddMocks( gc_space, context, { script } );
					runner = gse->GetRunner();
					ExecutionPointer ep;
					gc_space->Accumulate(
						nullptr,
						[ &runner, &context, &ep, &program, &parser ]() {
							program = parser->Parse();
							runner->Execute( context, ep, program );
						}
					);
				}
				catch ( Exception& e ) {
					last_error = e.ToString();
					if ( context ) {
						context = nullptr;
					}
				}
				catch ( std::runtime_error const& e ) {
					last_error = (std::string)"Internal error: " + e.what();
				};

				// the async handlers of the script run here, so their failed assertions surface here too
				try {
					gse->Finish();
				}
				catch ( Exception& e ) {
					last_error = e.ToString();
				}
				catch ( std::runtime_error const& e ) {
					last_error = (std::string)"Internal error: " + e.what();
				}

				if ( program ) {
					DELETE( program );
				}

				return last_error;
			}
		);
	}
}

}
}
