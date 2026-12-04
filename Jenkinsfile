pipeline {
  agent any

  options {
    timestamps()
    disableConcurrentBuilds()
  }

  environment {
    SERVER_ENV_DIR = '/etc/django'
  }

  stages {
    stage('Check deployment branch') {
      steps {
        script {
          if (env.BRANCH_NAME && env.BRANCH_NAME != 'develop') {
            error('Deployment only runs from the develop branch')
          }
        }
      }
    }

    stage('Checkout') {
      steps {
        checkout scm
      }
    }

    stage('Check server env') {
      steps {
        sh '''
          test -r "$SERVER_ENV_DIR/nimbus-web.env"
          docker network inspect nimbus_default >/dev/null
        '''
      }
    }

    stage('Build and deploy web') {
      steps {
        sh '''
          NIMBUS_WEB_ENV_FILE="$SERVER_ENV_DIR/nimbus-web.env" \
          docker compose -f docker-compose.yml up -d --build
        '''
      }
    }

    stage('Deployment status') {
      steps {
        sh '''
          NIMBUS_WEB_ENV_FILE="$SERVER_ENV_DIR/nimbus-web.env" \
          docker compose -f docker-compose.yml ps
        '''
      }
    }
  }
}
